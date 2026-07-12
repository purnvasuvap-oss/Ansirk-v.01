import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

const DEFAULT_BUCKET = 'ansirk-f3754.firebasestorage.app'
const STORAGE_SCOPE = 'https://www.googleapis.com/auth/devstorage.full_control'

function usage() {
  console.error('Usage: node scripts/apply-storage-cors.mjs <service-account-json|--firebase-cli> [cors-json] [bucket]')
  process.exit(1)
}

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

function signJwt(serviceAccount) {
  const now = Math.floor(Date.now() / 1000)
  const tokenUri = serviceAccount.token_uri || 'https://oauth2.googleapis.com/token'
  const header = {
    alg: 'RS256',
    typ: 'JWT',
  }
  const claim = {
    iss: serviceAccount.client_email,
    scope: STORAGE_SCOPE,
    aud: tokenUri,
    iat: now,
    exp: now + 3600,
  }
  const body = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(claim))}`
  const signature = crypto.sign('RSA-SHA256', Buffer.from(body), serviceAccount.private_key)
  return {
    assertion: `${body}.${base64Url(signature)}`,
    tokenUri,
  }
}

async function getAccessToken(serviceAccount) {
  const { assertion, tokenUri } = signJwt(serviceAccount)
  const response = await fetch(tokenUri, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(payload?.error_description || payload?.error || `Token request failed with ${response.status}`)
  }

  return payload.access_token
}

async function getFirebaseCliAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json')
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'))
  const accessToken = config.tokens?.access_token
  const expiresAt = Number(config.tokens?.expires_at || 0)
  const refreshToken = config.tokens?.refresh_token
  const clientId = config.tokens?.client_id || '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com'
  const clientSecret = config.tokens?.client_secret || 'j9iVZfS8kkCEFUPaAeJV0sAi'

  if (accessToken && expiresAt > Date.now() + 60000) {
    return accessToken
  }

  if (!refreshToken) {
    throw new Error('Firebase CLI refresh token was not found.')
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  })
  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(payload?.error_description || payload?.error || `Firebase CLI token refresh failed with ${response.status}`)
  }

  return payload.access_token
}

async function main() {
  const credentialPath = process.argv[2]
  const corsPath = process.argv[3] || 'storage.cors.json'
  const bucket = process.argv[4] || DEFAULT_BUCKET

  if (!credentialPath) usage()

  const cors = JSON.parse(await fs.readFile(path.resolve(corsPath), 'utf8'))
  const accessToken = credentialPath === '--firebase-cli'
    ? await getFirebaseCliAccessToken()
    : await getAccessToken(JSON.parse(await fs.readFile(path.resolve(credentialPath), 'utf8')))
  const response = await fetch(`https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}?fields=name,cors`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ cors }),
  })
  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(payload?.error?.message || `Bucket CORS update failed with ${response.status}`)
  }

  console.log(`Updated CORS for bucket ${payload.name}. Rules: ${payload.cors?.length || 0}`)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
