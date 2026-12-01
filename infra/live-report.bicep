@description('Existing preview dashboard created by the main deployment.')
param dashboardName string

@description('Rendered Grafana JSON with a datasource UID from an actual Portal export.')
param serializedData string

resource dashboard 'Microsoft.Dashboard/dashboards@2025-09-01-preview' existing = {
  name: dashboardName
}

resource definition 'Microsoft.Dashboard/dashboards/dashboardDefinitions@2025-09-01-preview' = {
  parent: dashboard
  name: 'default'
  properties: {
    serializedData: serializedData
  }
}

output definitionId string = definition.id
