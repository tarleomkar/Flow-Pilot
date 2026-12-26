'use client';

import { useState } from 'react';

type AccordionItem = {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
};

type LandingAccordionProps = {
  items: readonly AccordionItem[];
};

/**
 * FAQ accordion with one open panel at a time.
 */
export const LandingAccordion = ({ items }: LandingAccordionProps) => {
  const [openId, setOpenId] = useState(items[0]?.id ?? '');

  return (
    <div className="divide-y divide-white/10 overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-sm">
      {items.map((item) => {
        const isOpen = openId === item.id;

        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? '' : item.id)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors duration-300 hover:bg-white/5 sm:px-6"
            >
              <span className="text-sm font-medium text-white sm:text-base">
                {item.question}
              </span>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 text-lg text-zinc-300 transition-transform duration-300 ${
                  isOpen ? 'rotate-45 bg-white text-zinc-950' : ''
                }`}
              >
                +
              </span>
            </button>
            <div
              className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              }`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-5 text-sm leading-6 text-zinc-400 sm:px-6">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
