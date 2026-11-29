import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useEffect, useState } from 'react';
import { PanelActivity, usePanelActivity } from './PanelActivity';
afterEach(()=>{cleanup();vi.useRealTimers();});
it('pauses hidden nested polling while keeping unsaved form input and initialization intact',()=>{
 vi.useFakeTimers();const poll=vi.fn(),initialize=vi.fn();
 function Editor(){const active=usePanelActivity();const [value,setValue]=useState('');useEffect(()=>{initialize();const id=setInterval(()=>{if(active.current)poll()},1000);return()=>clearInterval(id)},[active]);return <input aria-label="draft" value={value} onChange={e=>setValue(e.target.value)}/>;}
 const tree=(visible:boolean)=><PanelActivity active={visible}><PanelActivity active><Editor/></PanelActivity></PanelActivity>;
 const ui=render(tree(true));fireEvent.change(screen.getByLabelText('draft'),{target:{value:'unsaved hotel'}});
 act(()=>vi.advanceTimersByTime(1000));expect(poll).toHaveBeenCalledTimes(1);
 ui.rerender(tree(false));act(()=>vi.advanceTimersByTime(5000));expect(poll).toHaveBeenCalledTimes(1);
 ui.rerender(tree(true));expect(screen.getByLabelText('draft')).toHaveValue('unsaved hotel');expect(initialize).toHaveBeenCalledTimes(1);
 act(()=>vi.advanceTimersByTime(1000));expect(poll).toHaveBeenCalledTimes(2);
});
