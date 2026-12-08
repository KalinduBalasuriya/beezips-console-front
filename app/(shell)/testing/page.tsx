"use client";
import React, { use, useState } from "react";

export default function testing() {
  const [count, setCount] = useState(0);

  const incrementCount = () => {
    setCount(count + 1);
  };
  const decrementCount = () => {
    setCount(count - 1);
  };
  let testMessage;

  const testApiCall = async () => {
    testMessage = "Testing message initialized: Calling api..";

    const response = await fetch("/api/productions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Test Production",
        date: "2024-06-01",
      }),
    });
    const data = await response.json();
    console.log(data);
  };
  testApiCall();

  return (
    <div className="p-12  flex flex-col justify-center items-center gap-4">
      <p className="text-lg font-bold">Testing client component...</p>
      <p className="text-sm py-1 px-2 bg-green-600 justify-center items-center text-center w-1/3 text-white rounded-2xl">
        {testMessage}
      </p>
      <p>{count}</p>
      <div className="flex gap-4">
        <button
          className="bg-green-600 px-4 py-2 rounded-full text-white hover:bg-green-900"
          onClick={incrementCount}
        >
          +
        </button>
        <button
          className="bg-red-600 px-4 rounded-full text-white hover:bg-red-900"
          onClick={decrementCount}
        >
          -
        </button>
      </div>
    </div>
  );
}
