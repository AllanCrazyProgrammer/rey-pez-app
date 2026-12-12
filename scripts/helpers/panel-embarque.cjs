module.exports = async function expandirEmbarque(page) {
  const boton = page.locator('.header-embarque .panel-toggle');
  await boton.waitFor();
  if (await boton.getAttribute('aria-expanded') === 'false') await boton.click();
  await page.locator('#cargaCon').waitFor();
};
