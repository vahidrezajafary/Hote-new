import { useState } from 'react';
import { useLang } from '@/lib/i18n';
import { NATIONALITIES, countryName, nationalityLanguage } from '@/lib/guest-nationality';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';

export function GuestIdentityFields({value,onChange}:{value:Record<string,unknown>;onChange:(patch:Record<string,string>)=>void}) {
  const {lang}=useLang();
  const [open,setOpen]=useState(false),[query,setQuery]=useState('');
  const l=(fa:string,tr:string,en:string)=>lang==='fa'?fa:lang==='tr'?tr:en;
  const country=String(value['nationality']||'');
  const style='w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm';
  const label=l('ملیت','Uyruk','Nationality');
  return <>
    <div className="col-span-2 space-y-1.5 text-sm"><span>{label}</span>
      <Popover open={open} onOpenChange={v=>{setOpen(v);setQuery('');}}><PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-label={label} aria-expanded={open} className="w-full justify-between">{country?countryName(country,lang):l('انتخاب ملیت','Uyruk seçin','Select nationality')} ▾</Button>
      </PopoverTrigger><PopoverContent className="w-80 p-2" align="start">
        <input autoFocus type="search" className={style} aria-label={l('جستجوی ملیت','Uyruk ara','Search nationality')} placeholder={l('جستجوی ملیت','Uyruk ara','Search nationality')} value={query} onChange={e=>setQuery(e.target.value)}/>
        <div role="listbox" aria-label={label} className="mt-2 max-h-56 overflow-auto">
          {NATIONALITIES.filter(code=>[code,countryName(code,lang),countryName(code,'en'),countryName(code,'fa'),countryName(code,'tr')].join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b)=>countryName(a,lang).localeCompare(countryName(b,lang),lang)).map(code=><button type="button" role="option" aria-selected={code===country} key={code} className="block w-full rounded px-3 py-2 text-start hover:bg-accent focus:bg-accent" onClick={()=>{onChange({nationality:code});setOpen(false);}}>{countryName(code,lang)} {code===country?'✓':''}</button>)}
        </div>
      </PopoverContent></Popover>
      {country&&<p className="text-muted-foreground">{l('زبان اولیه مهمان','Misafirin başlangıç dili','Initial guest language')}: {new Intl.DisplayNames([lang],{type:'language'}).of(nationalityLanguage(country))}</p>}
    </div>
    <label className="space-y-1.5 text-sm"><span>{l('نوع مدرک','Belge türü','Document type')}</span><select required className={style} value={String(value['document_type']||'')} onChange={e=>onChange({document_type:e.target.value})}><option value="">—</option><option value="passport">{l('پاسپورت','Pasaport','Passport')}</option><option value="id_card">{l('کارت شناسایی','Kimlik kartı','ID card')}</option></select></label>
    <label className="space-y-1.5 text-sm"><span>{l('شماره مدرک','Belge numarası','Document number')}</span><input required type="text" dir="ltr" maxLength={80} className={style} value={String(value['document_number']||'')} onChange={e=>onChange({document_number:e.target.value})}/></label>
  </>;
}
