import type { ElementType, ReactNode } from 'react';
import './type.css';

type Props = {
  text: string;
  as?: ElementType;
  className?: string;
  children?: ReactNode;
};

/** Risograph misregistration: the text plus an offset second plate multiplied on top. */
export function RisoText({ text, as: Tag = 'span', className = '' }: Props) {
  return (
    <Tag className={`riso ${className}`} data-plate={text}>
      {text}
    </Tag>
  );
}
