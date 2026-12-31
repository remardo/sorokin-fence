export const initial = () => ({version:1,title:'Мой участок',runs:[{name:'Лицевая сторона',length:'20'}],openings:[],height:'2',width:'1.1',spacing:'2.5',rows:'2',screws:'3',reserve:'5',shared:'0',prices:{sheet:'',post:'',rail:'',screw:'',work:'',delivery:''}});
export const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function fixed(value,scale=1000,{min=0,max=1000000,empty=false}={}) {
 const s=String(value).trim().replace(',','.'); if(s===''&&empty)return 0;
 const places=Math.log10(scale); if(!new RegExp(`^\\d+(?:\\.\\d{1,${places}})?$`).test(s)) throw Error('Введите неотрицательное число с точностью до '+places+' знаков.');
 const [a,b='']=s.split('.');const n=Number(a)*scale+Number(b.padEnd(places,'0'));if(!Number.isSafeInteger(n)||n<min*scale||n>max*scale)throw Error(`Число должно быть от ${min} до ${max}.`);return n;
}
const integer=(s,min,max)=>{if(!/^\d+$/.test(String(s))||+s<min||+s>max)throw Error(`Введите целое число от ${min} до ${max}.`);return +s;};
export function parseDraft(input){
 const d=typeof input==='string'?JSON.parse(input):input;
 if(!d||d.version!==1||!Array.isArray(d.runs)||d.runs.length<1||d.runs.length>20||!Array.isArray(d.openings)||d.openings.length>10||!d.prices)throw Error('Неизвестный формат копии.');
 const str=(s,max=100)=>{if(typeof s!=='string'||s.length>max)throw Error('Некорректное поле копии.');return s;};
 const n=initial(); n.title=str(d.title,200); n.runs=d.runs.map(r=>({name:str(r.name),length:str(r.length,20)}));n.openings=d.openings.map(o=>({name:str(o.name),width:str(o.width,20),price:str(o.price,20)}));
 for(const k of ['height','width','spacing','rows','screws','reserve','shared'])n[k]=str(d[k],20);
 for(const k of Object.keys(n.prices))n.prices[k]=str(d.prices[k],20);
 return n;
}
export function calculate(d){
 d=parseDraft(d);const height=fixed(d.height,1000,{min:.1,max:6}),width=fixed(d.width,1000,{min:.1,max:2}),spacing=fixed(d.spacing,1000,{min:.1,max:6});
 const rows=integer(d.rows,1,6),screws=integer(d.screws,1,20),reserve=fixed(d.reserve,100,{max:50}),shared=integer(d.shared,0,19);
 const runs=d.runs.map((r,i)=>{const mm=fixed(r.length,1000,{min:.1,max:200});const spans=Math.ceil(mm/spacing);return {...r,name:r.name.trim()||`Участок ${i+1}`,mm,spans,posts:spans+1,sheets:Math.ceil(mm/width),spanLength:mm/spans};});
 if(shared>runs.length-1)throw Error('Общих столбов может быть не больше количества участков минус один.');
 const totalMm=runs.reduce((a,r)=>a+r.mm,0),baseSheets=runs.reduce((a,r)=>a+r.sheets,0),extraSheets=Math.ceil(baseSheets*reserve/10000),sheets=baseSheets+extraSheets,posts=runs.reduce((a,r)=>a+r.posts,0)-shared,railMm=totalMm*rows,fasteners=baseSheets*rows*screws;
 const price={};for(const [k,v]of Object.entries(d.prices))price[k]=fixed(v,100,{max:10000000,empty:true});
 const openingRows=d.openings.map((o,i)=>({...o,name:o.name.trim()||`Проём ${i+1}`,mm:fixed(o.width,1000,{min:.1,max:20}),kopeks:fixed(o.price,100,{max:10000000,empty:true})}));
 const roundCost=(q,p,den=1)=>Number((BigInt(q)*BigInt(p)+BigInt(Math.floor(den/2)))/BigInt(den));
 const items=[['Профнастил',sheets,'шт.',price.sheet,roundCost(sheets,price.sheet)],['Столбы',posts,'шт.',price.post,roundCost(posts,price.post)],['Лаги',railMm/1000,'м',price.rail,roundCost(railMm,price.rail,1000)],['Саморезы',fasteners,'шт.',price.screw,roundCost(fasteners,price.screw)],...openingRows.map(o=>[o.name,1,'компл.',o.kopeks,o.kopeks])];
 const materials=items.reduce((a,r)=>a+r[4],0),work=roundCost(totalMm,price.work,1000),total=materials+work+price.delivery;
 if(!Number.isSafeInteger(total))throw Error('Сумма превышает допустимый предел.');
 const missingPrices=Object.entries(d.prices).filter(([,v])=>!v.trim()).map(([k])=>({sheet:'листы',post:'столбы',rail:'лаги',screw:'саморезы',work:'монтаж',delivery:'доставка'}[k]));for(const o of d.openings)if(!o.price.trim())missingPrices.push(o.name||'проём');
 return {height,width,rows,screws,shared,runs,openingRows,totalMm,baseSheets,extraSheets,sheets,posts,railMm,fasteners,items,materials,work,workPrice:price.work,delivery:price.delivery,total,missingPrices,pricesEmpty:Object.values(d.prices).every(v=>v.trim()==='')&&d.openings.every(o=>!o.price.trim())};
}
export const rub = k => (k/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₽';
export const num = n=> n.toLocaleString('ru-RU',{maximumFractionDigits:3});
export function csv(d,r){const rows=[['Объект',d.title],['Материал','Количество','Единица','Цена, руб.','Сумма, руб.'],...r.items.map(a=>[...a.slice(0,3),(a[3]/100).toFixed(2),(a[4]/100).toFixed(2)]),['Монтаж глухих участков',r.totalMm/1000,'м',(r.workPrice/100).toFixed(2),(r.work/100).toFixed(2)],['Доставка','','','',(r.delivery/100).toFixed(2)],['Итого','','','',(r.total/100).toFixed(2)],['Не учтены цены',r.missingPrices.join(', ')||'Все цены указаны'],['Примечание','Проёмы указаны отдельно; комплекты ворот включают собственные опоры. Лаги в погонных метрах, раскрой не учтён.']];return '\ufeff'+rows.map(row=>row.map(v=>'"'+String(v).replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n');}
