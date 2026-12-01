# Changelog

## Unreleased
- Align application source, Kubernetes manifest and Bicep with the NanoHack
  release: pinned immutable images, Node.js 24 runtime image, runtime tests and
  native Live Report infrastructure support.
- flight-ops: raise the flight board query limit from 30 to 50 concurrent flights.

## 1.0.0
- Initial platform: `gateway` plus `flight-ops`, `crew-scheduling`, `booking`,
  `baggage` and `telemetry-ingest` services on AKS behind API Management, with
  PostgreSQL and Redis, and the Ops Center dashboard.

