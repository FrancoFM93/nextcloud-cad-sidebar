# Security

The app fetches the selected file from Nextcloud using the active session. It relies on Nextcloud authorization and does not grant permissions, upload documents externally, or write drawing data. Treat every document as untrusted. Parsers use size and record limits, but this is a small project and not an independently audited security product.

For security issues, use GitHub private vulnerability reporting if available, or contact the maintainer privately before publishing exploit details. Do not attach confidential production files, credentials or internal infrastructure information. Include synthetic reproduction steps if possible.

## Español

La aplicación usa la sesión activa y los permisos de Nextcloud. No amplía permisos, sube documentos a terceros ni modifica planos. Los formatos deben tratarse como datos no confiables; los límites de análisis no sustituyen una auditoría de seguridad independiente.

Reporta vulnerabilidades de forma privada al mantenedor y evita adjuntar información empresarial confidencial.
