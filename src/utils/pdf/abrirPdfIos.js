import { Directory, Filesystem } from '@capacitor/filesystem';
import { FileOpener } from '@capacitor-community/file-opener';

// El visor nativo de iOS permite guardar en Archivos, compartir e imprimir.
// Usar la caché privada para que abrir una vista previa no publique el documento.
export async function abrirPdfIos(bytes, nombre) {
  const pdf = new Blob([bytes], { type: 'application/pdf' });
  if (!pdf.size) throw new Error('El PDF está vacío.');
  const data = await new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result.split(',')[1]);
    lector.onerror = () => reject(lector.error);
    lector.readAsDataURL(pdf);
  });
  const archivo = String(nombre || 'Rey Pez.pdf').replace(/[\\/:]/g, '-');
  const { uri } = await Filesystem.writeFile({
    directory: Directory.Cache,
    path: 'reypez/' + archivo,
    data,
    recursive: true,
  });
  await FileOpener.open({ filePath: uri, contentType: pdf.type, openWithDefault: true });
}
