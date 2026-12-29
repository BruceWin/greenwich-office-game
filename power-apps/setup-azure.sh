#!/usr/bin/env bash
# Run in Azure Cloud Shell (Bash). No key is requested, printed or saved.
set -euo pipefail
die() { echo "$*" >&2; exit 1; }
[[ $# == 3 || ( $# == 4 && $4 == --apply ) ]] || die 'Usage: bash setup-azure.sh SUBSCRIPTION_ID REGION NAME [--apply]'
sub=$1 region=$2 name=$3
[[ $sub =~ ^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$ ]] || die 'Use the subscription GUID.'
[[ $name =~ ^[a-z][a-z0-9-]{1,61}[a-z0-9]$ ]] || die 'Use a globally unique 3–63 character lowercase name starting with a letter and ending with a letter or digit.'
[[ $region =~ ^[a-z0-9]+$ ]] || die 'Use the Azure location code, for example northeurope.'
group=rg-greenwich-$name
for tool in az jq; do command -v "$tool" >/dev/null || die "Missing $tool. Use Azure Cloud Shell (Bash)."; done
azure() { az "$@" --only-show-errors --subscription "$sub"; }
account=$(azure account show -o json)
jq -e --arg id "$sub" '(.id|ascii_downcase)==($id|ascii_downcase) and .state=="Enabled" and .environmentName=="AzureCloud"' <<<"$account" >/dev/null || die 'Select an enabled public Azure subscription.'
jq -r '"Subscription: \(.name) (\(.id))\nDirectory: \(.tenantId)"' <<<"$account"
echo "Plan: register Microsoft.SignalRService if needed; use $group in $region; provision $name (Web PubSub, Free_F1, one unit)."
echo 'No paid fallback, key retrieval or role grants.'
[[ ${4:-} == --apply ]] || { echo 'Preview only. Check the directory and subscription, then repeat with --apply.'; exit 0; }
az webpubsub create --help >/dev/null || die 'Run az extension add --name webpubsub first.'
# az account list-locations only checks the default subscription.
locations=$(azure rest --method get --url "https://management.azure.com/subscriptions/$sub/locations?api-version=2022-12-01" --query 'value[].name' -o tsv)
grep -Fxq "$region" <<<"$locations" || die 'Region not found in this subscription.'
state=$(azure provider show --namespace Microsoft.SignalRService --query registrationState -o tsv)
if [[ $state != Registered ]]; then
  azure provider register --namespace Microsoft.SignalRService --wait -o none
fi
exists=$(azure group exists --name "$group" -o tsv)
case $exists in
  false) azure group create -n "$group" -l "$region" --tags GreenwichOffice="$name" -o none ;;
  true) tag=$(azure group show -n "$group" --query tags.GreenwichOffice -o tsv)
        [[ $tag == "$name" ]] || die "Refusing to reuse unrecognised group $group. Choose another name." ;;
  *) die 'Could not check the resource group.' ;;
esac
# Never treat a failed read as permission to create or update a resource.
services=$(azure webpubsub list -g "$group" -o json)
count=$(jq -er --arg n "$name" '[.[] | select((.name|ascii_downcase)==$n)] | length' <<<"$services")
if [[ $count == 0 ]]; then
  azure webpubsub create -g "$group" -n "$name" -l "$region" --kind WebPubSub --sku Free_F1 --unit-count 1 --tags GreenwichOffice="$name" -o none
fi
resource="/subscriptions/$sub/resourceGroups/$group/providers/Microsoft.SignalRService/webPubSub/$name"
relay=$(azure rest --method get --url "https://management.azure.com$resource?api-version=2024-03-01" -o json)
jq -e --arg name "$name" --arg region "$region" '
  .tags.GreenwichOffice==$name and .location==$region and .sku.name=="Free_F1" and .sku.capacity==1 and
  (.kind // "WebPubSub")=="WebPubSub" and .properties.provisioningState=="Succeeded" and
  .properties.hostName==($name+".webpubsub.azure.com") and .properties.disableLocalAuth!=true and
  .properties.resourceStopped!=true and .properties.publicNetworkAccess!="Disabled"' <<<"$relay" >/dev/null ||
  die 'Unexpected relay settings or provisioning incomplete. Inspect the resource in Azure. No existing relay was modified.'
echo "Verified: https://portal.azure.com/#resource$resource/overview"
echo "Code Apps connect-src: wss://$name.webpubsub.azure.com"
echo 'Next: configure the Dataverse team and secure plug-in step as described in install.html.'
