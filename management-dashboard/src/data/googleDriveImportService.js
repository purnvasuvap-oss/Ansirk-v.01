// Media galleries store a Google Drive folder link, not copies of the actual files --
// the school's own Drive stays the one place their photos/videos live. We never call the
// Drive API at all, so there is no API key to hold or protect on either side.
export function extractDriveFolderId(url = '') {
  const match = String(url).match(/folders\/([a-zA-Z0-9_-]+)/)
  return match ? match[1] : ''
}

export function isValidDriveLink(url = '') {
  return /^https:\/\/drive\.google\.com\/.+/.test(String(url).trim())
}
