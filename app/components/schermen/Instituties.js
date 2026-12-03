"use client";
// Wie beslist? De instituties en hun onderlinge relaties.
import { institutions } from "../../../lib/knowledge.mjs";
import Knowledge from "../Kennis.js";

export default function Instituties() {
  return <>
    <p>De grondwet verdeelt de bevoegdheden. Verken de instituties en hun onderlinge relaties.</p>
    <div className="institution-map">
      <a href="#instituties/president">President</a><span>benoemt ↓</span>
      <a href="#instituties/premier">Premier en regering</a><span>politieke verantwoordelijkheid · controle</span>
      <div><a href="#instituties/assemblee">Assemblée nationale</a><a href="#instituties/senat">Sénat</a></div>
    </div>
    <Knowledge items={institutions} query="" />
  </>;
}
