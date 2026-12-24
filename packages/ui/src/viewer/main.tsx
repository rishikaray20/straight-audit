// The program inside each pack file. It reads the data beside it and asks for nothing else.
import { unescaped } from '@straight-audit/core';
import { render } from 'preact';
import { Viewer } from './viewer.tsx';
import '../tokens.css';
import './viewer.css';

const newRoot = () => document.body.appendChild(document.createElement('div'));

const written = document.getElementById('pack')?.textContent ?? '';
render(<Viewer text={unescaped(written)} />, document.getElementById('root') ?? newRoot());
