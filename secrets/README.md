# Secrets

These files are read by Docker Compose at deploy time and mounted read-only
inside the container at `/run/secrets/<name>`. They are **never** baked into
the image.

> This directory and its contents are listed in `.gitignore` — never commit
> secret files to source control.

## Files required for production (`docker-compose.prod.yml`)

| File | Contains |
|---|---|
| `database_url.txt` | Full Postgres connection string |
| `postgres_password.txt` | Password for the Postgres `app_user` account |
| `anthropic_api_key.txt` | Anthropic API key — the only LLM provider `server/llm.ts` actually calls |

`docker-compose.prod.yml` only declares those three secrets today. OpenAI/Gemini keys are not
consumed anywhere in the current code path (see the "Known quirks" section of the root
`README.md`) — don't bother provisioning them unless that changes.

## How to create them on the VM

```sh
mkdir -p secrets
echo "postgres://app_user:YOURPASSWORD@chi-quantum-hr-db:5432/app_db" > secrets/database_url.txt
echo "YOURPASSWORD"   > secrets/postgres_password.txt
echo "sk-ant-..."     > secrets/anthropic_api_key.txt
chmod 600 secrets/*.txt
```

The `database_url.txt` password must match `postgres_password.txt`.
