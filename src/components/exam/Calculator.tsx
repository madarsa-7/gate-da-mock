"use client";

import { useState, useRef, useEffect } from "react";
import { X, GripVertical } from "lucide-react";

interface ExamCalculatorProps {
  onClose: () => void;
}

export default function ExamCalculator({ onClose }: ExamCalculatorProps) {
  const [display, setDisplay] = useState("0");
  const [memory, setMemory] = useState(0);
  const [prevValue, setPrevValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [newNumber, setNewNumber] = useState(true);
  const [position, setPosition] = useState({ x: 100, y: 100 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });

  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      if (!dragging) return;
      setPosition({
        x: e.clientX - dragStart.current.x,
        y: e.clientY - dragStart.current.y,
      });
    }
    function handleMouseUp() {
      setDragging(false);
    }
    if (dragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [dragging]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setDragging(true);
    dragStart.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };
  };

  const inputDigit = (digit: string) => {
    if (newNumber) {
      setDisplay(digit);
      setNewNumber(false);
    } else {
      setDisplay(display === "0" ? digit : display + digit);
    }
  };

  const inputDecimal = () => {
    if (newNumber) {
      setDisplay("0.");
      setNewNumber(false);
    } else if (!display.includes(".")) {
      setDisplay(display + ".");
    }
  };

  const calculate = (a: number, op: string, b: number): number => {
    switch (op) {
      case "+": return a + b;
      case "-": return a - b;
      case "×": return a * b;
      case "÷": return b !== 0 ? a / b : NaN;
      case "^": return Math.pow(a, b);
      case "mod": return a % b;
      default: return b;
    }
  };

  const handleOperator = (op: string) => {
    const current = parseFloat(display);
    if (prevValue !== null && operator && !newNumber) {
      const result = calculate(prevValue, operator, current);
      setDisplay(String(result));
      setPrevValue(result);
    } else {
      setPrevValue(current);
    }
    setOperator(op);
    setNewNumber(true);
  };

  const handleEquals = () => {
    if (prevValue === null || !operator) return;
    const current = parseFloat(display);
    const result = calculate(prevValue, operator, current);
    setDisplay(String(result));
    setPrevValue(null);
    setOperator(null);
    setNewNumber(true);
  };

  const handleScientific = (fn: string) => {
    const val = parseFloat(display);
    let result: number;
    switch (fn) {
      case "sin": result = Math.sin(val * Math.PI / 180); break;
      case "cos": result = Math.cos(val * Math.PI / 180); break;
      case "tan": result = Math.tan(val * Math.PI / 180); break;
      case "log": result = Math.log10(val); break;
      case "ln": result = Math.log(val); break;
      case "√": result = Math.sqrt(val); break;
      case "x²": result = val * val; break;
      case "1/x": result = 1 / val; break;
      case "π": result = Math.PI; break;
      case "e": result = Math.E; break;
      case "!": {
        let f = 1;
        for (let i = 2; i <= val; i++) f *= i;
        result = f;
        break;
      }
      case "±": result = -val; break;
      default: result = val;
    }
    setDisplay(String(result));
    setNewNumber(true);
  };

  const clear = () => {
    setDisplay("0");
    setPrevValue(null);
    setOperator(null);
    setNewNumber(true);
  };

  const buttons = [
    ["MC", "MR", "M+", "M-", "MS"],
    ["sin", "cos", "tan", "log", "ln"],
    ["x²", "√", "^", "!", "mod"],
    ["7", "8", "9", "÷", "C"],
    ["4", "5", "6", "×", "±"],
    ["1", "2", "3", "-", "1/x"],
    ["0", ".", "π", "+", "="],
  ];

  return (
    <div
      className="fixed z-50 shadow-2xl rounded-xl overflow-hidden border border-[#334155] bg-[#0f172a]"
      style={{ left: position.x, top: position.y, width: 320 }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3 py-2 bg-gradient-to-r from-[#1e293b] to-[#334155] cursor-grab active:cursor-grabbing select-none"
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-gray-300">
          <GripVertical size={14} /> Scientific Calculator
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
          <X size={16} />
        </button>
      </div>

      {/* Display */}
      <div className="px-3 py-2 bg-[#1e293b]">
        <div className="text-xs text-gray-500 h-4">
          {prevValue !== null && `${prevValue} ${operator}`}
        </div>
        <div className="text-2xl font-mono text-right text-white truncate">
          {display}
        </div>
      </div>

      {/* Buttons */}
      <div className="p-2 space-y-1">
        {buttons.map((row, ri) => (
          <div key={ri} className="grid grid-cols-5 gap-1">
            {row.map((btn) => {
              const isNumber = /^\d$/.test(btn) || btn === ".";
              const isOperator = ["+", "-", "×", "÷", "=", "^", "mod"].includes(btn);
              const isMemory = btn.startsWith("M");
              
              return (
                <button
                  key={btn}
                  onClick={() => {
                    if (isNumber && btn !== ".") inputDigit(btn);
                    else if (btn === ".") inputDecimal();
                    else if (btn === "C") clear();
                    else if (btn === "=") handleEquals();
                    else if (isOperator) handleOperator(btn);
                    else if (isMemory) {
                      if (btn === "MC") setMemory(0);
                      else if (btn === "MR") { setDisplay(String(memory)); setNewNumber(true); }
                      else if (btn === "M+") setMemory(memory + parseFloat(display));
                      else if (btn === "M-") setMemory(memory - parseFloat(display));
                      else if (btn === "MS") setMemory(parseFloat(display));
                    } else handleScientific(btn);
                  }}
                  className={`calculator-btn text-xs h-9 ${
                    isNumber
                      ? "bg-[#1e293b] font-semibold"
                      : isOperator
                      ? "bg-[var(--color-primary)]/20 text-[var(--color-primary)]"
                      : btn === "="
                      ? "bg-[var(--color-primary)] text-white"
                      : ""
                  }`}
                >
                  {btn}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
