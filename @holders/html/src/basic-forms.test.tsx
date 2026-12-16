import { hold, holdValue } from '@holders/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { CheckBox, TextBox } from './basic-forms.js';

afterEach(cleanup);

test('TextBox shows the held value and writes typed text back to the holder', () => {
    const name = holdValue('Ann');
    render(<TextBox label="Name:" value={name}/>);
    const input = screen.getByLabelText<HTMLInputElement>('Name:');
    expect(input.value).toBe('Ann');
    fireEvent.change(input, { target: { value: 'Bob' } });
    expect(name.get()).toBe('Bob');
});

test('Regression_2026_12_ErrorHolderShowsMessage', () => {
    render(<CheckBox label="Agree" value={holdValue(false)} error={hold('You must agree')}/>);
    expect(screen.getByText('You must agree')).toBeTruthy();
});

test.each(['parse', 'set'] as const)('Regression_2026_12_ShowsNonErrorThrownBy_%s', source => {
    const message = 'Invalid name';
    const value = { get: () => 'Ann', set: source === 'set' ? throwMessage : () => {} };
    render(<TextBox label="Name:" value={value} parse={source === 'parse' ? throwMessage : undefined}/>);
    fireEvent.change(screen.getByLabelText('Name:'), { target: { value: 'Bob' } });
    expect(screen.getByText(message)).toBeTruthy();

    function throwMessage(): never {
        throw message;
    }
});
