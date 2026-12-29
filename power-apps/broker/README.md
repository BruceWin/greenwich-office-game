# Greenwich Office join broker

`gw_JoinOffice` is an unbound Dataverse **action** with no request parameters and one String response property, `AccessUrl`. It issues a five-minute bearer URL for `wss://<resource>.webpubsub.azure.com/client/hubs/greenwichOffice`. Every successful call creates a new pseudonymous user ID and joins the same `office` group. Use a separate Azure Web PubSub resource for each environment to keep players apart. No rooms, shifts, Azure requests or Dataverse writes occur in this plug-in.

Building this package does not provision Azure, register Dataverse components, change app sharing or configure the environment-wide Code Apps CSP.

## Authorization is explicit team membership

An administrator must create a dedicated, non-default Dataverse owner team named **Greenwich Office Players**, add only approved game users, and configure its exact GUID below. The name is descriptive; the GUID is authoritative. Keep the app's shared population aligned with this membership. The broker does not discover or assert Power Apps app-sharing permissions automatically.

Admission requires all of the following on every call:

- The execution organization equals the configured Dataverse organization ID. Obtain it from `WhoAmI.OrganizationId` in your target tenant; a Power Platform environment ID is not the organization ID.
- The initiating user is the executing user; the step runs as **Calling User**, synchronously at stage 40, with depth 1 and no parent context. The only permitted input is optional `x-ms-app-name` metadata, which the broker ignores for authorization.
- The `systemuser` record explicitly has `isdisabled=false`, `accessmode=0` (Read-Write), no nonempty `applicationid`, and a nonempty `azureactivedirectoryobjectid`. Administrative, read-only, support, non-interactive and delegated-admin modes are denied. An administrator can play only through an ordinary Read-Write user account.
- The initiating user belongs to the configured team in `teammembership`.

Only the fixed user lookup and membership lookup use the SYSTEM organization service, so players do not need broad user/team read privileges. The plug-in does not grant Dataverse privileges or licences. It never performs writes. Disabled users, applications, missing configuration, read failures and denied users receive the same sanitized error without inner exception data.

The team is an **additional entitlement boundary**, not an automatic mirror of app sharing. Removing app sharing alone does not revoke this API entitlement. Remove team membership too. Membership/disabled status is checked when joining again; previously issued bearer URLs remain usable until expiry, and five-minute token expiry does **not** guarantee closure of an already-established socket. This direct-relay design does not provide immediate revocation, authoritative gameplay, per-player rate limiting or cheat prevention. The random user ID avoids publishing Dataverse/Entra identifiers, but it does not anonymize client-supplied game messages.

## Build and run the local contract tests

Use a .NET 10 SDK; the deployment assembly itself targets .NET Framework 4.6.2. Linux builds obtain Framework reference assemblies from NuGet. Run these commands from this directory:

```sh
dotnet pack Greenwich.OfficeBroker.csproj -c Release -o artifacts
dotnet run --project tests/ContractTests.csproj -c Release
```

The artifact is `artifacts/Greenwich.OfficeBroker.1.0.0.nupkg`. Register the **package**, not the loose unsigned DLL. Microsoft supports unsigned SDK-style assemblies inside plug-in packages. The package contains only this plug-in DLL and package metadata/readme; the Dataverse SDK is supplied by the sandbox. Keep package identity/version stable for subsequent package updates as required by Dataverse.

The executable tests load the actual net462 release assembly on .NET 10, invoke its public `IPlugin.Execute` interface with mocked Dataverse records, and validate emitted JWTs with Microsoft's independent JWT library. They cover token scope/expiry/pseudonyms and authorization/configuration failure paths. This is not execution inside the Dataverse .NET Framework sandbox and does not prove live registration, CSP, resource-key validity or network latency. Framework-only SDK compatibility warning NU1701 is acknowledged only in the test runner; production compilation treats warnings as errors.

## Register only after approval

Use an approved administrator connection to the **trial** environment, a solution with publisher prefix `gw`, and the current Plug-in Registration Tool (PRT). No registration script runs automatically.

1. In PRT choose **Register New Package**, select the nupkg and the intended solution. Confirm sandbox/database registration of `Greenwich.OfficeBroker.JoinOffice`. Do not register the unsigned DLL as a standalone assembly.
2. Create Custom API `gw_JoinOffice`: Binding Type **Global**, Is Function **No**, Is Private **No**, Enabled for Workflow **No**, Allowed Custom Processing Step Type **Sync and Async**, and **leave Plugin Type empty**. Create no request parameters. Sync/Async is an immutable creation-time choice. The main-operation plug-in cannot receive secure configuration; Microsoft documents the PostOperation workaround used here.
3. Add a Custom API Response Property with Unique Name `AccessUrl`, Type **String**, bound to this API. No logical entity name is needed. Do not attach this plug-in as the API's main-operation handler.
4. Register exactly one step for message `gw_JoinOffice`, no primary entity, stage **PostOperation (40)**, execution mode **Synchronous**, deployment **Server**, run in context **Calling User**, rank **1**. Do not add filtering attributes or images. Leave unsecure configuration empty and populate **secure configuration** as below. Protect administrative rights to alter steps: this API must permit synchronous processing for Microsoft's workaround, so other privileged step registrations could inspect or replace its output.
5. Include the package, API, response property and step in the solution. Secure step configuration is environment-specific and does not move in solution exports; re-enter it securely at each approved destination. Protect it using Dataverse administrative access. Never paste real values into source, chat, deployment logs or unsecure configuration.
6. Configure the Code Apps environment CSP to permit the exact `wss://<resource>.webpubsub.azure.com` connect origin using the supported Power Platform admin setting. This is an environment-wide change requiring separate approval. No wildcard is needed for the relay. Dataverse calls must use the supported authenticated Code Apps connection, not a resource key embedded in JavaScript.

Secure step configuration shape (replace placeholders only in the secure admin field):

```json
{
  "OrganizationId": "<target WhoAmI OrganizationId>",
  "OfficeTeamId": "<Greenwich Office Players team GUID>",
  "ConnectionString": "Endpoint=https://<resource>.webpubsub.azure.com;AccessKey=<server-only resource access key>;Version=1.0;"
}
```

The client calls authenticated `POST /api/data/v9.2/gw_JoinOffice` with `{}` and reads `AccessUrl`. Use WebSocket subprotocol `json.webpubsub.azure.v1` (or the supported Web PubSub client SDK). Keep URLs only in memory and redact them from logs. Reconnects needing a fresh URL must call the broker again. Access URLs are bearer credentials and can be replayed until expiry; a fresh pseudonym is not a single-use ticket.

## Acceptance before enabling players

After approval and registration, use an entitled test user to invoke the API and connect two browsers to the same office; verify movement/presence and measure actual end-to-end latency. Confirm a nonmember, disabled user and application caller cannot obtain `AccessUrl`. Confirm wrong/missing secure configuration fails closed without exposing secrets. Verify the hosted app's actual CSP permits the socket. Stop or disable the step if live acceptance fails; an API without its step returns no usable URL.

The reported Free F1 service supports 20 simultaneous connections and 20,000 outbound 2-KiB-equivalent messages per day. Fan-out counts per receiving connection. Movement must be throttled and tested against that quota; this build neither verifies the current Azure tier nor protects the daily allowance against an entitled abusive client. Use a paid tier only after an explicit cost decision.

## Primary references

- [Custom API secure-configuration workaround and private-message restriction](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/custom-api#you-cant-set-secure-and-unsecure-configuration-for-the-custom-api-main-operation-plug-in).
- [Supported Framework targeting and unsigned plug-in packages](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/build-and-package).
- [Package registration using PRT](https://learn.microsoft.com/en-us/power-platform/developer/howto/cli-create-package).
- [Azure SDK client-token implementation](https://github.com/Azure/azure-sdk-for-js/blob/main/sdk/web-pubsub/web-pubsub/src/hubClient.ts): HTTPS audience, UTF-8 access-key string, HS256, `sub`, `role` and `webpubsub.group` claims. This broker uses framework cryptography to avoid uploading runtime dependencies; its signature and claims are checked independently in the tests.
- [Web PubSub client protocols and group-scoped permissions](https://learn.microsoft.com/en-us/azure/azure-web-pubsub/concept-client-protocols).
- [Web PubSub quotas and outbound-byte accounting](https://azure.microsoft.com/en-us/pricing/details/web-pubsub/): small outbound messages accumulate toward 2-KB billing equivalents; do not round every small movement packet up to one full billing message.
- [Code Apps CSP configuration](https://learn.microsoft.com/en-us/power-apps/developer/code-apps/how-to/content-security-policy).
