#!/usr/bin/env node

const apiUrl = process.env.API_URL || 'http://localhost:8080'
const specUrl = `${apiUrl.replace(/\/$/, '')}/docs/swagger.json`

const expected = {
  '/health': ['get'],
  '/login': ['post'],
  '/register': ['post'],
  '/me': ['get', 'patch'],
  '/me/password': ['patch'],
  '/contact': ['post'],
  '/email-validation/check/{user_id}/{validation_hash}': ['get'],
  '/email-validation/resend': ['post'],
  '/media': ['get', 'post'],
  '/media/{media_id}': ['get', 'patch', 'put', 'delete'],
  '/media/{media_id}/upload-from-file': ['post'],
  '/media/{media_id}/upload-from-url': ['post'],
  '/media/{media_id}/social-summary': ['get'],
  '/media/{media_id}/storages/{storage_id}/upload-from-file': ['post'],
  '/media/{media_id}/storages/{storage_id}/upload-from-url': ['post'],
  '/media/{media_id}/storages/{storage_id}/files/{file_id}/download': ['post'],
  '/media/{media_id}/storages/{storage_id}/files/{file_id}/raw/{download_id}': ['get'],
  '/media/{media_id}/albums': ['get', 'post'],
  '/media/{media_id}/comments': ['get', 'post'],
  '/media/{media_id}/reviews': ['get', 'post'],
  '/media/{media_id}/likes': ['get', 'post'],
  '/media/{media_id}/favorites': ['get', 'post'],
  '/media/{media_id}/images': ['get', 'post'],
  '/media/{media_id}/image-sizes': ['get', 'post'],
  '/media/{media_id}/videos': ['get', 'post'],
  '/media/{media_id}/documents': ['get', 'post'],
  '/media/{media_id}/rolling-stock': ['get', 'post'],
  '/albums': ['get', 'post'],
  '/albums/{album_id}': ['get', 'patch', 'put', 'delete'],
  '/albums/{album_id}/comments': ['get', 'post'],
  '/albums/{album_id}/media': ['get', 'post'],
  '/albums/{album_id}/social-summary': ['get'],
  '/albums/{album_id}/likes': ['get', 'post'],
  '/albums/{album_id}/favorites': ['get', 'post'],
  '/comments': ['get', 'post'],
  '/comments/{comment_id}/social-summary': ['get'],
  '/comments/{comment_id}/likes': ['get', 'post'],
  '/information': ['get', 'post'],
  '/information/{information_id}/effects': ['get', 'post'],
  '/information/{information_id}/votes': ['get', 'post'],
  '/search': ['get'],
  '/map': ['get'],
  '/companies': ['get', 'post'],
  '/companies/{company_id}/information': ['get', 'post'],
  '/companies/{company_id}/paint-schemes': ['get', 'post'],
  '/manufacturers': ['get', 'post'],
  '/manufacturers/{manufacturer_id}/information': ['get', 'post'],
  '/locations': ['get', 'post'],
  '/locations/{location_id}/information': ['get', 'post'],
  '/locations/{location_id}/track-gauges': ['get', 'post'],
  '/locations/{location_id}/paths': ['get', 'post'],
  '/paths': ['get', 'post'],
  '/paths/{path_id}/locations': ['get', 'post'],
  '/paths/{path_id}/points': ['get', 'post'],
  '/routes': ['get', 'post'],
  '/routes/{route_id}/sections': ['get', 'post'],
  '/routes/{route_id}/information': ['get', 'post'],
  '/rolling-stock': ['get', 'post'],
  '/rolling-stock/{rolling_stock_id}/media': ['get', 'post'],
  '/rolling-stock/{rolling_stock_id}/information': ['get', 'post'],
  '/rolling-stock/{rolling_stock_id}/freight-car': ['get', 'post'],
  '/rolling-stock/{rolling_stock_id}/passenger-car': ['get', 'post'],
  '/rolling-stock/{rolling_stock_id}/non-revenue-car': ['get', 'post'],
  '/states': ['get', 'post'],
  '/states/{state_id}/cities': ['get', 'post'],
  '/track-gauges': ['get', 'post'],
  '/track-gauges/{gauge_id}/locations': ['get', 'post'],
  '/freight-car-categories': ['get', 'post'],
  '/freight-car-types': ['get', 'post'],
  '/freight-car-gross-weight-types': ['get', 'post'],
  '/locomotive-designs': ['get', 'post'],
  '/locomotive-designs/{locomotive_design_id}/gauges': ['get', 'post'],
  '/passenger-car-types': ['get', 'post'],
  '/passenger-car-materials': ['get', 'post'],
  '/non-revenue-car-types': ['get', 'post'],
  '/freight-cars': ['get', 'post'],
  '/passenger-cars': ['get', 'post'],
  '/non-revenue-cars': ['get', 'post'],
  '/locomotives': ['get', 'post'],
  '/paint-schemes': ['get', 'post'],
  '/sigo-regionals': ['get', 'post'],
  '/users': ['get', 'post'],
  '/mail': ['get', 'post'],
  '/health': ['get'],
  '/docs/swagger.json': ['get'],
  '/docs/swagger.yaml': ['get'],
  '/docs/openapi': ['get'],
}

const response = await fetch(specUrl)
if (!response.ok) {
  throw new Error(`Failed to fetch ${specUrl}: ${response.status} ${response.statusText}`)
}

const document = await response.json()
const paths = document.paths || {}
const failures = []

for (const [path, methods] of Object.entries(expected)) {
  if (!paths[path]) {
    failures.push(`Missing path ${path}`)
    continue
  }

  for (const method of methods) {
    if (!paths[path][method]) {
      failures.push(`Missing ${method.toUpperCase()} ${path}`)
    }
  }
}

if (failures.length > 0) {
  console.error(failures.join('\n'))
  process.exit(1)
}

console.log(`OpenAPI contract smoke passed for ${specUrl}`)
