using System;
using System.IdentityModel.Tokens.Jwt;
using System.Linq;
using System.Text;
using System.Text.Json;
using Greenwich.OfficeBroker;
using Microsoft.IdentityModel.Tokens;
using Microsoft.Xrm.Sdk;
using Microsoft.Xrm.Sdk.Query;
using Moq;

internal static class Program
{
    // Synthetic key only. The trailing '=' deliberately catches accidental base64 decoding.
    private const string Key = "c3ludGhldGljLXRlc3Qta2V5LW5vdC1hLXJlYWwtYXp1cmUtc2VjcmV0IQ==";
    private const string Audience = "https://mot.webpubsub.azure.com/client/hubs/greenwichOffice";
    private static int passed;

    private static void Main()
    {
        var valid = new Scenario();
        var before = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        valid.Join();
        var first = ReadAndValidate(valid.Url);
        valid.Inputs["x-ms-app-name"] = "Greenwich Office";
        valid.Join();
        var second = ReadAndValidate(valid.Url);
        Check(first.Subject != second.Subject && first.Subject != valid.UserId.ToString("N"), "new pseudonym per join");
        using (var json = JsonDocument.Parse(first.Payload.SerializeToJson()))
        {
            var claims = json.RootElement;
            Check(claims.GetProperty("role").EnumerateArray().Select(x => x.GetString()).OrderBy(x => x)
                .SequenceEqual(new[] { "webpubsub.joinLeaveGroup.office", "webpubsub.sendToGroup.office" }), "office-only roles");
            Check(claims.GetProperty("webpubsub.group").EnumerateArray().Single().GetString() == "office", "one shared office");
            Check(claims.GetProperty("exp").GetInt64() - claims.GetProperty("iat").GetInt64() == 300 &&
                claims.GetProperty("iat").GetInt64() >= before &&
                claims.GetProperty("exp").GetInt64() <= DateTimeOffset.UtcNow.ToUnixTimeSeconds() + 300, "five-minute token");
            Check(claims.EnumerateObject().Select(x => x.Name).OrderBy(x => x)
                .SequenceEqual(new[] { "aud", "exp", "iat", "role", "sub", "webpubsub.group" }), "no identity or key claims");
        }
        Check(Guid.TryParseExact(first.Subject, "N", out _), "pseudonym format");

        Deny("disabled", s => s.User["isdisabled"] = true);
        Deny("missing enabled flag", s => s.User.Attributes.Remove("isdisabled"));
        foreach (var mode in new[] { 1, 2, 3, 4, 5 })
            Deny("access mode " + mode, s => s.User["accessmode"] = new OptionSetValue(mode));
        Deny("missing access mode", s => s.User.Attributes.Remove("accessmode"));
        Deny("application user", s => s.User["applicationid"] = Guid.NewGuid());
        Deny("missing Entra identity", s => s.User.Attributes.Remove("azureactivedirectoryobjectid"));
        Deny("not entitled", s => s.Memberships.Entities.Clear());
        Deny("wrong organization", s => s.Context.SetupGet(c => c.OrganizationId).Returns(Guid.NewGuid()));
        Deny("impersonated step", s => s.Context.SetupGet(c => c.UserId).Returns(Guid.NewGuid()));
        Deny("main operation", s => s.Context.SetupGet(c => c.Stage).Returns(30));
        Deny("asynchronous", s => s.Context.SetupGet(c => c.Mode).Returns(1));
        Deny("wrong message", s => s.Context.SetupGet(c => c.MessageName).Returns("WhoAmI"));
        Deny("nested invocation", s => s.Context.SetupGet(c => c.Depth).Returns(2));
        Deny("parent context", s => s.Context.SetupGet(c => c.ParentContext).Returns(Mock.Of<IPluginExecutionContext>()));
        Deny("unexpected input alongside app metadata", s => { s.Inputs["x-ms-app-name"] = "Greenwich Office"; s.Inputs["group"] = "other"; });
        Deny("missing secure config", s => s.Configuration = null);
        Deny("malformed secure config", s => s.Configuration = "not JSON " + Key);
        Deny("unsecure config cannot substitute", s => { s.Unsecure = s.Configuration; s.Configuration = null; });
        valid.Configuration = valid.Configuration.Replace("mot.webpubsub.azure.com/", "Office-02.webpubsub.azure.com");
        valid.Join();
        ReadAndValidate(valid.Url, "https://office-02.webpubsub.azure.com/client/hubs/greenwichOffice");
        foreach (var endpoint in new[] { "http://abc.webpubsub.azure.com", "https://abc.webpubsub.azure.com.example.org",
            "https://a.b.webpubsub.azure.com", "https://abc.webpubsub.azure.com:8080", "https://abc.webpubsub.azure.com/path",
            "https://user@abc.webpubsub.azure.com", "https://abc.webpubsub.azure.com?redirect=evil" })
            Deny("invalid endpoint " + endpoint, s => s.Configuration = s.Configuration.Replace("https://mot.webpubsub.azure.com/", endpoint));
        Deny("missing key", s => s.Configuration = s.Configuration.Replace(Key, ""));
        Deny("read failure sanitization", s => s.Service.Setup(x => x.Retrieve(It.IsAny<string>(), It.IsAny<Guid>(), It.IsAny<ColumnSet>()))
            .Throws(new Exception(Key)));
        Console.WriteLine($"PASS: {passed} broker contract checks; actual net462 assembly, synthetic credentials, mocked Dataverse.");
    }

    private static JwtSecurityToken ReadAndValidate(string url, string audience = Audience)
    {
        Check(url.StartsWith(audience.Replace("https://", "wss://") + "?access_token=", StringComparison.Ordinal), "configured WebSocket endpoint");
        var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
        handler.ValidateToken(url.Split("access_token=")[1], new TokenValidationParameters
        {
            ValidateIssuer = false,
            ValidAudience = audience,
            ValidateAudience = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(Key)),
            ValidAlgorithms = new[] { SecurityAlgorithms.HmacSha256 },
            ValidateLifetime = true,
            RequireExpirationTime = true,
            ClockSkew = TimeSpan.Zero
        }, out var token);
        Check(token is JwtSecurityToken, "independent JWT validator accepted signature/audience/lifetime");
        return (JwtSecurityToken)token;
    }

    private static void Deny(string name, Action<Scenario> arrange)
    {
        var scenario = new Scenario();
        arrange(scenario);
        try { scenario.Join(); }
        catch (InvalidPluginExecutionException error)
        {
            Check(error.Message == "Greenwich Office join denied or unavailable. Contact the app administrator." &&
                error.InnerException == null && !scenario.Outputs.Contains("AccessUrl"), name);
            return;
        }
        throw new Exception("Unexpected admission: " + name);
    }

    private static void Check(bool condition, string name)
    {
        if (!condition) throw new Exception("FAIL: " + name);
        passed++;
        Console.WriteLine("PASS: " + name);
    }

    private sealed class Scenario
    {
        public readonly Guid UserId = Guid.NewGuid();
        public readonly Guid OrganizationId = Guid.NewGuid();
        public readonly Guid TeamId = Guid.NewGuid();
        public readonly Mock<IPluginExecutionContext> Context = new Mock<IPluginExecutionContext>();
        public readonly Mock<IOrganizationService> Service = new Mock<IOrganizationService>(MockBehavior.Strict);
        public readonly ParameterCollection Inputs = new ParameterCollection();
        public readonly ParameterCollection Outputs = new ParameterCollection();
        public readonly Entity User;
        public readonly EntityCollection Memberships = new EntityCollection();
        public string Configuration;
        public string Unsecure;
        public string Url => (string)Outputs["AccessUrl"];
        private readonly Mock<IServiceProvider> provider = new Mock<IServiceProvider>(MockBehavior.Strict);

        public Scenario()
        {
            Configuration = JsonSerializer.Serialize(new { OrganizationId, OfficeTeamId = TeamId,
                ConnectionString = "Endpoint=https://mot.webpubsub.azure.com/;AccessKey=" + Key + ";Version=1.0;" });
            User = new Entity("systemuser", UserId) { ["isdisabled"] = false, ["accessmode"] = new OptionSetValue(0),
                ["azureactivedirectoryobjectid"] = Guid.NewGuid() };
            Memberships.Entities.Add(new Entity("teammembership", Guid.NewGuid()));
            Context.SetupGet(c => c.MessageName).Returns("gw_JoinOffice");
            Context.SetupGet(c => c.Stage).Returns(40);
            Context.SetupGet(c => c.Mode).Returns(0);
            Context.SetupGet(c => c.Depth).Returns(1);
            Context.SetupGet(c => c.OrganizationId).Returns(OrganizationId);
            Context.SetupGet(c => c.UserId).Returns(UserId);
            Context.SetupGet(c => c.InitiatingUserId).Returns(UserId);
            Context.SetupGet(c => c.InputParameters).Returns(Inputs);
            Context.SetupGet(c => c.OutputParameters).Returns(Outputs);
            Service.Setup(s => s.Retrieve("systemuser", UserId, It.IsAny<ColumnSet>())).Returns(User);
            Service.Setup(s => s.RetrieveMultiple(It.Is<QueryBase>(q => IsEntitlementQuery(q, TeamId, UserId)))).Returns(Memberships);
            var factory = new Mock<IOrganizationServiceFactory>(MockBehavior.Strict);
            factory.Setup(f => f.CreateOrganizationService(null)).Returns(Service.Object);
            provider.Setup(p => p.GetService(typeof(IPluginExecutionContext))).Returns(Context.Object);
            provider.Setup(p => p.GetService(typeof(IOrganizationServiceFactory))).Returns(factory.Object);
        }

        public void Join() => new JoinOffice(Unsecure, Configuration).Execute(provider.Object);

        private static bool IsEntitlementQuery(QueryBase query, Guid team, Guid user)
        {
            // Model the public membership result: the wrong user/team cannot obtain a match.
            var q = query as QueryExpression;
            return q != null && q.EntityName == "teammembership" && q.Criteria.FilterOperator == LogicalOperator.And &&
                q.Criteria.Conditions.Count == 2 && q.Criteria.Conditions.All(c => c.Operator == ConditionOperator.Equal) &&
                q.Criteria.Conditions.Any(c => c.AttributeName == "teamid" && c.Values.Single().Equals(team)) &&
                q.Criteria.Conditions.Any(c => c.AttributeName == "systemuserid" && c.Values.Single().Equals(user));
        }
    }
}
