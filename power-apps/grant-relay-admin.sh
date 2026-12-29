#!/usr/bin/env bash
# Optional: delegate management of one Greenwich relay to another administrator.
set -euo pipefail
[[ $# == 3 || ( $# == 4 && $4 == --apply ) ]] || { echo 'Usage: bash grant-relay-admin.sh SUBSCRIPTION_ID NAME USER_OBJECT_ID [--apply]' >&2; exit 1; }
sub=$1 name=$2 user=$3
guid='^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$'
[[ $sub =~ $guid && $user =~ $guid && $name =~ ^[a-z][a-z0-9-]{1,61}[a-z0-9]$ ]] || { echo 'Check the subscription GUID, relay name and Entra user object GUID.' >&2; exit 1; }
scope="/subscriptions/$sub/resourceGroups/rg-greenwich-$name/providers/Microsoft.SignalRService/webPubSub/$name"
role=8cf5e20a-e4b2-4e9d-b3a1-5ceb692c2761
tag=$(az resource show --ids "$scope" --query tags.GreenwichOffice -o tsv --only-show-errors)
[[ $tag == "$name" ]] || { echo 'Not a relay provisioned by setup-azure.sh.' >&2; exit 1; }
echo "SignalR/Web PubSub Contributor for Entra user $user on $scope only."
echo 'This permits reading keys, changing and deleting the relay. Never grant this to players.'
[[ ${4:-} == --apply ]] || { echo 'Preview only. Check the user and scope, then repeat with --apply.'; exit 0; }
existing=$(az role assignment list --subscription "$sub" --scope "$scope" --fill-principal-name false \
  --query "[?principalId=='${user,,}' && ends_with(roleDefinitionId, '/$role')].id" -o tsv --only-show-errors)
if [[ -n $existing ]]; then echo 'Role already assigned.'; exit 0; fi
az role assignment create --subscription "$sub" --scope "$scope" --role "$role" \
  --assignee-object-id "$user" --assignee-principal-type User --only-show-errors --query id -o tsv
