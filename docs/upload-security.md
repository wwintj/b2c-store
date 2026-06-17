# Upload security

This project keeps upload validation centralized in `src/lib/uploads/upload-security.ts` and `src/lib/uploads/file-storage.ts`.
Every upload entry should use these helpers before writing files to disk.

## Allowed upload types

| Use case | Extensions | Max size | Visibility |
| --- | --- | ---: | --- |
| Product images | `.jpg`, `.jpeg`, `.png`, `.webp` | 10 MB | Public |
| Product videos | `.mp4`, `.webm`, `.mov` | 100 MB | Public |
| Product attachments | `.pdf`, `.doc`, `.docx`, `.xls`, `.xlsx`, `.zip` | 50 MB | Public |
| Blog images | `.jpg`, `.jpeg`, `.png`, `.webp` | 10 MB | Public |
| Payment QR codes | `.jpg`, `.jpeg`, `.png`, `.webp` | 5 MB | Public |
| Payment proofs | `.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf` | 10 MB | Public customer submission |
| Contact/about images | `.jpg`, `.jpeg`, `.png`, `.webp` | 10 MB | Public |
| Digital product files | `.pdf`, `.zip`, `.txt`, `.doc`, `.docx`, `.xls`, `.xlsx`, `.csv` | 100 MB | Private |

The helper checks the extension, declared MIME type, file size, and basic magic bytes for common binary formats such as JPEG, PNG, WebP, PDF, ZIP/Office, MP4/MOV, and WebM.

## Globally blocked file types

Dangerous executable, script, markup, key, certificate, database, and backup-like extensions are blocked for every upload policy. Examples include:

`.php`, `.phtml`, `.phar`, `.asp`, `.aspx`, `.jsp`, `.cgi`, `.pl`, `.py`, `.rb`, `.sh`, `.bash`, `.zsh`, `.fish`, `.exe`, `.dll`, `.so`, `.dylib`, `.bat`, `.cmd`, `.com`, `.scr`, `.msi`, `.ps1`, `.vbs`, `.js`, `.mjs`, `.cjs`, `.jsx`, `.ts`, `.tsx`, `.html`, `.htm`, `.xhtml`, `.svg`, `.xml`, `.env`, `.pem`, `.key`, `.crt`, `.cer`, `.sql`, `.sqlite`, `.db`, `.jar`, `.war`.

SVG is blocked by default because it can contain scripts, event handlers, external references, and other browser-executable content. If SVG support is ever required, it should be added only with strict server-side sanitization.

## File names

The application preserves `originalFileName` for admin display and download names, but never uses it directly as the physical path.

Stored files use a generated safe name:

```text
timestamp-uuid-safe-basename.ext
```

The stored file name is unique, strips path separators/control characters, and is checked before serving. This prevents names such as `../../evil.jpg` from escaping the upload directory.

## Public and private files

Public uploads live under:

```text
/var/lib/b2c-store/uploads
```

The `/uploads/...` routes only serve files from known public subdirectories and add security headers:

- `X-Content-Type-Options: nosniff`
- restrictive `Content-Security-Policy`
- cache headers
- safe `Content-Disposition`

Private files, such as digital product downloads, should live under:

```text
/var/lib/b2c-store/private
```

Private files must not be exposed through `/uploads`. They should be downloaded only through an authenticated route that checks order ownership, a valid download token, or admin permission, and should use:

```text
X-Content-Type-Options: nosniff
Cache-Control: private, no-store
Content-Disposition: attachment
```

## Deployment permissions

The PM2 user running Next.js must be able to create and write the upload directories. Recommended server paths:

```text
/var/lib/b2c-store/uploads
/var/lib/b2c-store/private
/var/lib/b2c-store/temp
```

Do not make the private directory available through Nginx static aliases.

## Future object storage

If uploads are moved to Cloudflare R2, S3, or another object storage provider, keep the same server-side validation before uploading objects. Object storage should not be treated as a substitute for extension, MIME, magic-byte, size, and filename validation.
