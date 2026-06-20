# Integration Testing

## Smoke Test

Run the root smoke check after starting the API and frontend:

```sh
make integration-smoke
```

The script checks:

- `GET http://localhost:8080/health`
- `GET http://localhost:8080/docs/swagger.json`
- `GET http://localhost:5173/`
- `GET http://localhost:5173/api/health`

The last request verifies that the Vite development proxy can reach the API.

## Contract Smoke

Run the OpenAPI contract smoke when the API is running:

```sh
make contract-smoke
```

The contract smoke fetches `/docs/swagger.json` and checks the route/method
surface used by the frontend API services, including auth/account, contact,
media/FileMgr, albums/social actions, search/map, domain resources, nested
relationships, staff/admin resources, and docs endpoints. This check is still
route-level; feature behavior belongs in submodule tests and end-to-end specs.

For a broader local pass, start the API, run the contract smoke, build the
frontend, and run Cypress:

```sh
make full-stack-smoke
```

You can override URLs when ports differ:

```sh
API_URL=http://localhost:18080 WEB_URL=http://localhost:4173 make integration-smoke
```

## Frontend E2E

`infotrem-web` contains Cypress tests. The default suite uses `cy.intercept`
fixtures for deterministic smoke coverage of auth, media, albums, upload,
comments, reviews, search, map, contact, and admin flows.

Run Cypress against the Vite preview server:

```sh
yarn --cwd infotrem-web build
yarn --cwd infotrem-web test:e2e
```

Run Cypress against a development server:

```sh
yarn --cwd infotrem-web test:e2e:dev
```

These specs validate browser behavior and request contracts against
backend-shaped fixture data. Add separate live integration specs only when
seeded userver/API data is available and stable.

## Backend Tests

Use the backend test targets for API behavior:

```sh
make -C infotrem-api unit-test
make -C infotrem-api integration-test
make -C infotrem-api db-smoke
```

`integration-test` needs database environment variables. `db-smoke` exercises
migration, fixture, and search behavior against the configured test database.

## Test Boundaries

Root smoke tests should stay shallow and fast. Detailed behavior belongs in the
owning submodule:

- UI behavior and browser flows in `infotrem-web`.
- API handlers, services, migrations, and fixture loading in `infotrem-api`.
