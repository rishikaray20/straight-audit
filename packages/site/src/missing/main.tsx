import { render } from 'preact';
import '../pages.ts';
import { SnappedCord } from './snapped-cord.tsx';

const place = document.getElementById('cord');
if (place) render(<SnappedCord />, place);
