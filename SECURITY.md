# Security Policy

## Reporting a Vulnerability

Please do **not** report security vulnerabilities through public GitHub issues, pull requests, or discussions.

If you discover a security vulnerability in Tavlo (such as authentication bypass, IDOR/authorization flaws, CSRF, XSS, SQL injection, or credential exposure), report it privately using **GitHub Private Vulnerability Reporting**:

1. Navigate to [https://github.com/azmil666/tavlo/security/advisories/new](https://github.com/azmil666/tavlo/security/advisories/new).
2. Provide a clear description of the vulnerability, affected component/route, potential impact, and minimal steps to reproduce.

If private vulnerability reporting is not enabled on the repository yet, open a minimal issue asking how to establish a private contact channel—without including exploit details, payloads, or proof-of-concept code.

## Scope & Expectations

- Allow reasonable time for triage and remediation before any public disclosure.
- Test only against your own local instance or your own test account; do not probe or attempt to access other users' data on the staging deployment (`tavlo-staging-web.onrender.com` / `tavlo-staging-api.onrender.com`).

## Security Architecture Reference

For details on Tavlo's session cookies, CSRF guards, rate limiting, and owner-only authorization rules, see [docs/engineering/SECURITY.md](docs/engineering/SECURITY.md).
