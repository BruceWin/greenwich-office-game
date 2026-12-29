import { getClient } from '@microsoft/power-apps/data';

// Use the host's signed-in Dataverse connection. No Azure key or reusable
// player credential belongs in the app, browser storage or build settings.
export function officeAccessFor(schema) {
  const operationName = 'gw_JoinOffice';
  const tableName = Object.keys(schema).find(name => schema[name].apis?.[operationName]);
  if (!tableName) return null;
  const client = getClient(schema);
  return async () => {
    const result = await client.executeAsync({
      dataverseRequest: { action: 'customapi', parameters: { tableName, operationName } }
    });
    if (!result.success || !result.data?.AccessUrl) throw new Error('Office unavailable');
    return result.data.AccessUrl;
  };
}
