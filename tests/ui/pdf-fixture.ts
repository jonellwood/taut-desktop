export function pdf(){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 500] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>','', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 500] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 for(const [index,title] of [[3,'First page in TAUT'],[5,'Second page in TAUT']] as const){const stream=`BT /F1 20 Tf 40 420 Td (${title}) Tj ET`;objects[index]=`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;}
 let output='%PDF-1.4\n';const offsets=[0];objects.forEach((value,i)=>{offsets.push(Buffer.byteLength(output));output+=`${i+1} 0 obj\n${value}\nendobj\n`;});const xref=Buffer.byteLength(output);output+=`xref\n0 8\n0000000000 65535 f \n${offsets.slice(1).map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
 return Buffer.from(output).toString('base64');
}
