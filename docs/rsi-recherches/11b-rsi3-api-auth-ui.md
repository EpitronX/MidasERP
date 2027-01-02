# RSI ③b — Recherche R19 (API publique / Auth / UI R22)

- **Date** : 2027-01-01
- **Auteur** : sous-agent `ui-next` (iceman-free) — mission RSI ③b
- **Périmètre** : flux 5 (API publique/jetons/clés), flux 6 (auth/sessions/utilisateurs), volet 7 (UI transversale R22)
- **Règle** : R19 (recherche en ligne obligatoire, 3 axes, 3-5 URLs/axe + 1 phrase de synthèse)

## Axe 1 — Zero-trust API publique, jetons signés (Ed25519/Bearer), révocation et binding

Sources (consultées 2027-01-01) :
1. OWASP REST Security Cheat Sheet — JWT validation (`iss`/`aud`/`exp`, rejet `alg:none`) : https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html#jwt
2. OWASP JSON Web Token Cheat Sheet — algorithmes de signature / bonnes pratiques JOSE : https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html (référence OWASP JWT) et https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html
3. RFC 8725 — JSON Web Token Best Current Practices (allowlist d'algorithme, validation stricte claims) : https://www.rfc-editor.org/rfc/rfc8725.html
4. OpenID FAPI 2.0 Security Profile — bearer en header uniquement, vérification validité/intégrité/expiration/révocation, restriction d'audience, sender-constrained tokens : https://openid.net/specs/fapi-security-profile-2_0.html
5. OWASP WSTG — Testing for OAuth/Token weaknesses (révocation, replay, durée de vie) : https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/05-Authorization_Testing/05-Testing_for_OAuth_Weaknesses

**Synthèse (1 phrase)** : Une API publique zero-trust doit traiter chaque requête comme non fiable : jeton signé à algorithme allowlisté (vérification signature + `exp`/`aud`/issuer + binding client/tenant), transmis uniquement en header `Authorization: Bearer`, à durée de vie courte, avec révocation effective (liste/jti) et rate limiting proche du point d'entrée pour borner replay/bruteforce.

## Axe 2 — Gestion de sessions HMAC/cookies sécurisés et rate limiting login

Sources (consultées 2027-01-01) :
1. MDN Web Docs — Session management (cookie `Secure`/`HttpOnly`/`SameSite`, rotation d'ID de session sur changement de privilège, invalidation serveur) : https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Session_management
2. OWASP Session Management Cheat Sheet — attributs cookie, expiration côté serveur, défense en profondeur : https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
3. NIST SP 800-63B (Digital Identity Guidelines, session management) — cookies session accessibles HTTPS uniquement, `HttpOnly`, `SameSite`, opaque, expiration bornée : https://pages.nist.gov/800-63-4/sp800-63b.html
4. OWASP Authentication Failures / rate limiting login (A07:2025 guidance) — limite par compte+IP, verrouillage progressif, réponses génériques anti-énumération, logging : https://owasp.org/Top10/2025/A07_2025-Authentication_Failures/
5. OWASP Cross-Site Request Forgery Prevention Cheat Sheet — `SameSite` en défense en profondeur, token CSRF pour actions sensibles : https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html

**Synthèse (1 phrase)** : Une session cookie signée (HMAC) doit rester opaque, `HttpOnly`+`Secure`+`SameSite` (Lax/Strict selon flux), à TTL court et révocable côté serveur ; le login doit combiner rate limiting (par IP et par compte), réponse d'erreur générique et protection anti-automatisation pour neutraliser brute-force/credential stuffing sans fuite d'énumération.

## Axe 3 — UX formulaires : Loi de Hick, validation inline, progressive disclosure

Sources (consultées 2027-01-01) :
1. Nielsen Norman Group — How to Report Errors in Forms (10 guidelines, validation inline, message au bon moment, pas d'effacement de saisie) : https://www.nngroup.com/articles/errors-forms-design-guidelines/
2. Nielsen Norman Group — Minimize Cognitive Load (Hick's law / progressive disclosure : réduire les choix visibles, révéler le secondaire à la demande) : https://www.nngroup.com/articles/minimize-cognitive-load/
3. Baymard Institute — Usability Testing of Inline Form Validation (timing `blur`/submit, éviter validation prématurée, conserver la saisie) : https://baymard.com/blog/inline-form-validation
4. U.S. Web Design System (USWDS) — Create a user profile / form patterns (progressive disclosure, une chose à la fois, validation claire) : https://designsystem.digital.gov/patterns/create-a-user-profile/
5. GOV.UK Design System — Validation pattern & "One thing per page" (erreurs explicites, focus sur l'erreur, pas de perte de données) : https://design-system.service.gov.uk/patterns/validation/

**Synthèse (1 phrase)** : Pour réduire la charge cognitive (Loi de Hick) et les abandons, un formulaire ERP doit n'exposer que les champs indispensables (options avancées repliées), valider en ligne au bon moment (`blur`/soumission, pas à chaque frappe prématurée), afficher des messages d'erreur actionnables près du champ et ne jamais réinitialiser la saisie en cas d'erreur.
