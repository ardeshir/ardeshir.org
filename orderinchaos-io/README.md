# orderinchaos.io holding page

Static Cloudflare Worker (assets only). Deploy from this folder:

    npx wrangler@latest deploy

The `custom_domain` routes attach orderinchaos.io and www.orderinchaos.io
and create their DNS records automatically (zone is already in the same
Cloudflare account).
