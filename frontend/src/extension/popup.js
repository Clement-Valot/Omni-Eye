const status = document.getElementById('status')
const button = document.getElementById('sync')

async function show() {
  const { status: last } = await chrome.storage.local.get('status')
  if (last) status.textContent = `${new Date(last.at).toLocaleString('fr-FR')} : ${last.message}`
}

button.addEventListener('click', async () => {
  button.disabled = true
  status.textContent = 'Envoi…'
  await chrome.runtime.sendMessage('sync')
  await show()
  button.disabled = false
})

void show()
