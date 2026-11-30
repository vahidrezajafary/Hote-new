import { useState } from 'react';
import { render,screen,fireEvent,cleanup } from '@testing-library/react';
import { afterEach,describe,it,expect,vi } from 'vitest';
import { Input } from './input';
afterEach(cleanup);
function Fixture({disabled=false,step=1}:{disabled?:boolean;step?:number}) {
 const [n,setN]=useState('1');
 return <label>Guests<Input type="number" aria-label="Guests" min={1} max={3} step={step} disabled={disabled} value={n} onChange={e=>setN(e.target.value)}/></label>;
}
describe('touch number controls',()=>{
 it('updates controlled React forms and disables at both bounds',()=>{
  render(<Fixture/>);
  expect(screen.getByRole('button',{name:'− Guests'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'+ Guests'}));
  expect(screen.getByRole('spinbutton')).toHaveValue(2);
  fireEvent.click(screen.getByRole('button',{name:'+ Guests'}));
  expect(screen.getByRole('spinbutton')).toHaveValue(3);
  expect(screen.getByRole('button',{name:'+ Guests'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'− Guests'}));
  expect(screen.getByRole('spinbutton')).toHaveValue(2);
 });
 it('allows typing and retains fractional step',()=>{
  render(<Fixture step={0.5}/>);
  fireEvent.click(screen.getByRole('button',{name:'+ Guests'}));
  expect(screen.getByRole('spinbutton')).toHaveValue(1.5);
  fireEvent.change(screen.getByRole('spinbutton'),{target:{value:'2.5'}});
  fireEvent.click(screen.getByRole('button',{name:'− Guests'}));
  expect(screen.getByRole('spinbutton')).toHaveValue(2);
 });
 it('does not submit the form or bypass disabled controls',()=>{
  const submit=vi.fn();render(<form onSubmit={submit}><Fixture disabled/></form>);
  fireEvent.click(screen.getByRole('button',{name:'+ Guests'}));
  expect(screen.getByRole('spinbutton')).toHaveValue(1);expect(submit).not.toHaveBeenCalled();
 });
});
