# AerDigital.ro

Site-ul principal AerDigital.ro, separat de proiectele de pe subdomenii.

## Tehnologie

- Vite
- React
- TypeScript
- Tailwind CSS
- PHP doar pentru endpoint-ul formularului de contact, copiat in build din `public/send-email.php`

## Lucru local

```sh
npm install
npm run dev
```

## Verificare inainte de publicare

```sh
npm run lint
npm run test
npm run build
```

Folderul `dist/` este inclus intentionat in Git, deoarece cPanel Git Version Control copiaza doar output-ul public construit local.

## Deploy cPanel

`.cpanel.yml` copiaza continutul din `dist/` in:

```sh
$HOME/public_html/
```

Deploy-ul nu ruleaza comenzi de stergere. Folderele de subdomenii existente in `public_html/`, cum ar fi `daniel-anca.aerdigital.ro` sau `eduard-si-lorena.aerdigital.ro`, raman neatinse.
