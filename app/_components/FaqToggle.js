"use client"
import { useState } from "react";
import { LuCirclePlus } from "react-icons/lu";
export default function FaqToggle({question, answer, width}){
    const [showText, setShowText] = useState(false)
    return (
      <div className={`flex flex-col space-y-6 ${width}`}>
        <div className="border-t border-line"></div>
        <div className="flex items-center justify-between group cursor-pointer" onClick={()=> setShowText((prev) => !prev)}>
          <p
            className={`${
              !showText ? "text-ink" : "text-primary-700 dark:text-sky-300"
            } font-mono font-bold text-md transition-colors group-hover:text-primary-700 dark:group-hover:text-sky-300`}
          >
            {question}
          </p>
          <span
            className={`${
              !showText ? "text-ink" : "text-primary-700 dark:text-sky-300"
            } text-2xl transition-colors group-hover:text-primary-700 dark:group-hover:text-sky-300`}
          >
            <LuCirclePlus />
          </span>
        </div>
          {showText && <p className="font-mono text-mute text-md font-normal select-none leading-relaxed">{answer}</p>}
      </div>
    );
}