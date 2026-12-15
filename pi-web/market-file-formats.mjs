export const fileFormats={
  docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  odt:'application/vnd.oasis.opendocument.text',
  odp:'application/vnd.oasis.opendocument.presentation',
  pdf:'application/pdf',
  txt:'text/plain',
  png:'image/png',
  jpg:'image/jpeg',
  jpeg:'image/jpeg',
};
export const marketMaxFileBytes=10*1024*1024;
export const marketMaxUploadBytes=marketMaxFileBytes+256*1024;
export const fileExtension=name=>(typeof name==='string'?/\.([a-z0-9]+)$/i.exec(name)?.[1]||'':'').toLowerCase();
