import * as React from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A native number field with touch-sized controls; keeps HTML form validation. */
export const NumberInput=React.forwardRef<HTMLInputElement,React.ComponentProps<'input'>>(
  ({className,disabled,readOnly,onChange,value,defaultValue,...props},forwardedRef)=>{
    const input=React.useRef<HTMLInputElement|null>(null);
    const [current,setCurrent]=React.useState(value??defaultValue??'');
    const shown=value??current;
    const number=shown===''?null:Number(shown);
    const locked=disabled||readOnly;
    const change=(direction:number)=>{
      const el=input.current;if(!el||locked)return;
      const before=el.value;
      if(props.step==='any') {
        const next=Math.max(props.min===undefined?-Infinity:Number(props.min),Math.min(props.max===undefined?Infinity:Number(props.max),(Number(before)||0)+direction));
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(el,String(next));
      } else {
        direction>0?el.stepUp():el.stepDown();
        const next=el.value;
        el.value=before;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(el,next);
      }
      el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const button='grid size-9 shrink-0 touch-manipulation place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-35';
    return <span data-number-stepper dir="ltr" className={cn('inline-flex w-full min-w-0 items-center rounded-full border border-input bg-secondary text-foreground',className,'gap-1 p-1 h-auto')}>
      <input {...props} type="number" value={value} defaultValue={defaultValue} disabled={disabled} readOnly={readOnly}
        ref={el=>{input.current=el;if(typeof forwardedRef==='function')forwardedRef(el);else if(forwardedRef)forwardedRef.current=el;}}
        onChange={event=>{setCurrent(event.target.value);onChange?.(event);}}
        className="h-9 w-full min-w-8 flex-1 appearance-none bg-transparent p-0 text-center text-base font-semibold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"/>
      <button type="button" aria-label={`− ${props['aria-label']??props.name??''}`} disabled={locked||(number!==null&&props.min!==undefined&&number<=Number(props.min))} onClick={()=>change(-1)} className={cn(button,'order-first hover:bg-muted')}><Minus className="size-4"/></button>
      <button type="button" aria-label={`+ ${props['aria-label']??props.name??''}`} disabled={locked||(number!==null&&props.max!==undefined&&number>=Number(props.max))} onClick={()=>change(1)} className={cn(button,'bg-gold text-primary-foreground hover:brightness-105')}><Plus className="size-4"/></button>
    </span>;
  });
NumberInput.displayName='NumberInput';
