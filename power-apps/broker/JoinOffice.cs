using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Xrm.Sdk;
using Microsoft.Xrm.Sdk.Query;

namespace Greenwich.OfficeBroker
{
    public sealed class JoinOffice : IPlugin
    {
        private const string Denied = "Greenwich Office join denied or unavailable. Contact the app administrator.";
        private readonly string secureConfiguration;

        public JoinOffice(string unsecureConfiguration, string secureConfiguration)
        {
            // Never read secrets from unsecure configuration, inputs or the browser.
            this.secureConfiguration = secureConfiguration;
        }

        public void Execute(IServiceProvider serviceProvider)
        {
            try
            {
                var context = (IPluginExecutionContext)serviceProvider.GetService(typeof(IPluginExecutionContext));
                if (context.MessageName != "gw_JoinOffice" || context.Stage != 40 || context.Mode != 0 ||
                    context.Depth != 1 || context.ParentContext != null ||
                    context.InitiatingUserId == Guid.Empty || context.UserId != context.InitiatingUserId)
                    throw new InvalidOperationException();
                // Dataverse includes the calling app's name even on this parameterless action.
                foreach (var name in context.InputParameters.Keys)
                    if (name != "x-ms-app-name") throw new InvalidOperationException();

                var config = Deserialize<Configuration>(secureConfiguration);
                Guid organizationId, teamId;
                if (!Guid.TryParse(config.OrganizationId, out organizationId) || organizationId == Guid.Empty ||
                    context.OrganizationId != organizationId ||
                    !Guid.TryParse(config.OfficeTeamId, out teamId) || teamId == Guid.Empty)
                    throw new InvalidOperationException();

                var factory = (IOrganizationServiceFactory)serviceProvider.GetService(typeof(IOrganizationServiceFactory));
                // Elevation is confined to these authorization reads. No writes or caller-selected queries.
                var service = factory.CreateOrganizationService(null);
                var user = service.Retrieve("systemuser", context.InitiatingUserId,
                    new ColumnSet("isdisabled", "accessmode", "applicationid", "azureactivedirectoryobjectid"));
                if (!user.Contains("isdisabled") || user.GetAttributeValue<bool>("isdisabled") ||
                    user.GetAttributeValue<OptionSetValue>("accessmode")?.Value != 0 ||
                    user.GetAttributeValue<Guid>("applicationid") != Guid.Empty ||
                    user.GetAttributeValue<Guid>("azureactivedirectoryobjectid") == Guid.Empty)
                    throw new InvalidOperationException();

                var membership = new QueryExpression("teammembership") { ColumnSet = new ColumnSet(false), TopCount = 1 };
                membership.Criteria.AddCondition("teamid", ConditionOperator.Equal, teamId);
                membership.Criteria.AddCondition("systemuserid", ConditionOperator.Equal, context.InitiatingUserId);
                if (service.RetrieveMultiple(membership).Entities.Count == 0)
                    throw new InvalidOperationException();

                var settings = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                foreach (var part in config.ConnectionString.Split(new[] { ';' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    var pair = part.Split(new[] { '=' }, 2);
                    if (pair.Length != 2 || settings.ContainsKey(pair[0].Trim())) throw new InvalidOperationException();
                    settings.Add(pair[0].Trim(), pair[1].Trim());
                }
                string endpoint, key;
                if (!settings.TryGetValue("Endpoint", out endpoint) ||
                    !Regex.IsMatch(endpoint.ToLowerInvariant(), @"\Ahttps://[a-z][a-z0-9-]{1,61}[a-z0-9]\.webpubsub\.azure\.com/?\z") ||
                    !settings.TryGetValue("AccessKey", out key) || string.IsNullOrWhiteSpace(key))
                    throw new InvalidOperationException();

                var hostPath = endpoint.TrimEnd('/').ToLowerInvariant().Substring("https://".Length) + "/client/hubs/greenwichOffice";
                var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                var payload = new Token
                {
                    Audience = "https://" + hostPath,
                    Subject = Guid.NewGuid().ToString("N"),
                    IssuedAt = now,
                    Expires = now + 300,
                    Roles = new[] { "webpubsub.joinLeaveGroup.office", "webpubsub.sendToGroup.office" },
                    Groups = new[] { "office" }
                };
                var unsigned = Encode(Encoding.UTF8.GetBytes("{\"alg\":\"HS256\",\"typ\":\"JWT\"}")) + "." + Encode(Serialize(payload));
                // Web PubSub SDKs use the UTF-8 access-key STRING, not base64-decoded bytes.
                using (var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(key)))
                {
                    var token = unsigned + "." + Encode(hmac.ComputeHash(Encoding.UTF8.GetBytes(unsigned)));
                    context.OutputParameters["AccessUrl"] = "wss://" + hostPath + "?access_token=" + token;
                }
            }
            catch (Exception)
            {
                // Do not attach inner exceptions or trace configuration, identities or bearer URLs.
                throw new InvalidPluginExecutionException(Denied);
            }
        }

        private static string Encode(byte[] value) => Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');

        private static T Deserialize<T>(string value)
        {
            using (var stream = new MemoryStream(Encoding.UTF8.GetBytes(value)))
                return (T)new DataContractJsonSerializer(typeof(T)).ReadObject(stream);
        }

        private static byte[] Serialize<T>(T value)
        {
            using (var stream = new MemoryStream())
            {
                new DataContractJsonSerializer(typeof(T)).WriteObject(stream, value);
                return stream.ToArray();
            }
        }

        [DataContract]
        private sealed class Configuration
        {
            [DataMember(IsRequired = true)] public string OrganizationId { get; set; }
            [DataMember(IsRequired = true)] public string OfficeTeamId { get; set; }
            [DataMember(IsRequired = true)] public string ConnectionString { get; set; }
        }

        [DataContract]
        private sealed class Token
        {
            [DataMember(Name = "aud")] public string Audience { get; set; }
            [DataMember(Name = "sub")] public string Subject { get; set; }
            [DataMember(Name = "iat")] public long IssuedAt { get; set; }
            [DataMember(Name = "exp")] public long Expires { get; set; }
            [DataMember(Name = "role")] public string[] Roles { get; set; }
            [DataMember(Name = "webpubsub.group")] public string[] Groups { get; set; }
        }
    }
}
