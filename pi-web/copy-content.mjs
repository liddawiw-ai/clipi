// Copy explicitly chosen public/user content from a user gesture. Native
// clipboard first, then a temporary editable text field for restrictive WebViews.
// No global selection or contextmenu event handler is used.
export async function copySelectedContent(browser,doc,value){
  const text=typeof value==='string'?value:'';
  if(!text)return false;
  try{
    if(typeof browser.clipboard?.writeText==='function'){
      await browser.clipboard.writeText(text);
      return true;
    }
  }catch{/* Embedded browsers can deny the Clipboard API. */}
  const previous=doc.activeElement;
  const field=doc.createElement('textarea');
  field.value=text;field.readOnly=true;
  field.setAttribute('aria-label','Copy');
  field.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
  doc.body.appendChild(field);
  try{
    field.focus({preventScroll:true});field.select();
    field.setSelectionRange(0,text.length);
    return doc.execCommand?.('copy')===true;
  }catch{return false;}
  finally{
    try{if(doc.activeElement===field)previous?.focus?.({preventScroll:true});}
    catch{/* A removed dialog or input cannot be focused. */}
    finally{field.remove();}
  }
}
