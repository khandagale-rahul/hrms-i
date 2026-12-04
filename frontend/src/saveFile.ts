/** Hands a downloaded file to the browser to save, under the given name. */
export function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Revoke after the click has started the download.
  setTimeout(() => URL.revokeObjectURL(url))
}
