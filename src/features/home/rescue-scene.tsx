import { ProductIcon } from "@/components/product-icon";
import styles from "./story.module.css";

const sceneLabels = [
  "A resource is offered",
  "A request is agreed",
  "Pickup connects the two",
  "The receiver confirms receipt",
];
const cratePositions = [
  [97, 244],
  [97, 244],
  [258, 327],
  [444, 250],
];

export function RescueScene({ step }: { step: number }) {
  const [x, y] = cratePositions[step];
  return (
    <div
      className={styles.scene}
      data-step={step}
      role="img"
      aria-label={`Illustrative rescue, step ${step + 1}: ${sceneLabels[step]}. No live donation or delivery is represented.`}
    >
      <div className={styles.sceneLabel} aria-hidden="true">
        <span className={styles.sceneIndicator} />
        {sceneLabels[step]}
      </div>
      <svg viewBox="0 0 600 450" fill="none" aria-hidden="true">
        <defs>
          <linearGradient
            id="market-wall"
            x1="52"
            y1="190"
            x2="192"
            y2="320"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#f9ead1" />
            <stop offset="1" stopColor="#e4cda4" />
          </linearGradient>
          <linearGradient
            id="partner-wall"
            x1="390"
            y1="180"
            x2="550"
            y2="340"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#dde8cb" />
            <stop offset="1" stopColor="#bed0ae" />
          </linearGradient>
          <filter
            id="scene-shadow"
            x="-50%"
            y="-50%"
            width="200%"
            height="200%"
          >
            <feDropShadow
              dx="0"
              dy="8"
              stdDeviation="8"
              floodColor="#68764c"
              floodOpacity=".12"
            />
          </filter>
        </defs>
        <ellipse cx="308" cy="351" rx="244" ry="59" fill="#e9eddd" />
        <path
          d="M28 338c84-7 132 46 244 44s199-40 302-31"
          stroke="#dedfcb"
          strokeWidth="28"
          strokeLinecap="round"
        />
        <path
          d="M91 338c61 1 91 30 158 31s127-27 222-28"
          stroke="#fffdf5"
          strokeWidth="2"
          strokeDasharray="6 11"
          strokeLinecap="round"
        />
        <g opacity=".45">
          <path d="M230 104h75v93h-75z" fill="#e6e8d8" />
          <path d="m220 104 48-32 48 32" fill="#dfe4cf" />
          <path
            d="M251 123h13v20h-13zm23 0h13v20h-13zm-23 32h13v20h-13zm23 0h13v20h-13z"
            fill="#fffdf5"
          />
          <path d="M319 142h48v68h-48z" fill="#e4e9d9" />
          <path d="M329 158h11v14h-11zm17 0h11v14h-11z" fill="#fcfbf1" />
        </g>
        <g filter="url(#scene-shadow)">
          <path
            d="m54 188 118-31 39 24v119l-117 34-40-26V188Z"
            fill="url(#market-wall)"
          />
          <path d="m54 188 118-31 39 24-117 34-40-27Z" fill="#f8e5c4" />
          <path d="m94 215 117-34v119L94 334V215Z" fill="#e9d0a4" />
          <path d="m94 215 117-34v-29L94 183v32Z" fill="#cda66c" />
          <path d="m84 186 130-36 12 22-130 36-12-22Z" fill="#b88652" />
          <path d="m84 186 130-36 5 10-130 36-5-10Z" fill="#fff2d7" />
          <path d="m107 210 88-23v89l-88 25v-91Z" fill="#b99b69" />
          <path
            d="m116 219 32-9v59l-32 9v-59Zm42-12 27-7v59l-27 7v-59Z"
            fill="#faf0cf"
          />
          <path d="m105 280 95-26v18l-95 26v-18Z" fill="#725f42" />
          <path
            d="m111 299 7-2v26l-7 2v-26Zm78-22 6-2v27l-6 2v-27Z"
            fill="#947548"
          />
          <path d="M65 221v42l18 12v-43l-18-11Z" fill="#f6e7c7" />
        </g>
        <g filter="url(#scene-shadow)">
          <path
            d="m391 204 106-27 52 37v112l-105 31-53-37V204Z"
            fill="url(#partner-wall)"
          />
          <path d="m391 204 106-27 52 37-105 30-53-40Z" fill="#edf2dc" />
          <path d="m444 244 105-30v112l-105 31V244Z" fill="#c6d6b7" />
          <path d="m461 263 27-7v73l-27 8v-74Z" fill="#829879" />
          <path
            d="m496 250 35-10v38l-35 10v-38Z"
            fill={step === 3 ? "#efc779" : "#f8f4d9"}
          />
          <path
            d="m513 245 1 39m-18-17 35-10"
            stroke="#b1c39d"
            strokeWidth="3"
          />
          <path d="m403 236 22 17v29l-22-16v-30Z" fill="#eff2d9" />
          <path d="m383 204 114-33 63 42-116 34-61-43Z" fill="#729367" />
          <path d="m383 204 61 43v9l-61-44v-8Z" fill="#51754b" />
          <path d="m444 247 116-34v8l-116 34v-8Z" fill="#618456" />
        </g>
        <g>
          <path
            d="M55 290v49m0-17-14-9m14-7 13-12"
            stroke="#a4b18c"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <ellipse cx="48" cy="285" rx="24" ry="33" fill="#a7bf87" />
          <ellipse cx="66" cy="292" rx="20" ry="27" fill="#91ad71" />
          <path
            d="M559 284v53"
            stroke="#a5af8e"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <ellipse cx="556" cy="278" rx="24" ry="33" fill="#b7cba0" />
        </g>
        <path
          className={styles.route}
          d="M179 314c37 33 86 46 128 31s83-36 143-23"
          stroke="#527c48"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="5 7"
          pathLength="1"
          style={{ opacity: step > 0 ? 1 : 0.15 }}
        />
        <g
          className={styles.agreement}
          style={{
            opacity: step > 0 ? 1 : 0,
            transform: step > 0 ? "translateY(0)" : "translateY(9px)",
          }}
        >
          <rect
            x="243"
            y="219"
            width="100"
            height="44"
            rx="22"
            fill="#fffdf7"
            stroke="#d9e2ce"
          />
          <path
            d="m259 241 5 5 10-11"
            stroke="#6d8b55"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <text
            x="282"
            y="245"
            fontSize="11"
            fill="#5e7753"
            fontFamily="sans-serif"
          >
            Agreed
          </text>
        </g>
        <g
          className={styles.vehicle}
          style={{
            opacity: step > 1 ? 1 : 0,
            transform: `translate(${step === 3 ? 87 : 0}px,0)`,
          }}
        >
          <path d="M242 334h62v37h-62v-37Z" fill="#73925e" />
          <path d="M304 345h24l15 16v10h-39v-26Z" fill="#8caa75" />
          <path d="M312 350h12l10 12h-22v-12Z" fill="#edf2de" />
          <circle cx="260" cy="373" r="10" fill="#52634a" />
          <circle cx="260" cy="373" r="4" fill="#c8d5b9" />
          <circle cx="324" cy="373" r="10" fill="#52634a" />
          <circle cx="324" cy="373" r="4" fill="#c8d5b9" />
        </g>
        <g
          className={styles.resource}
          style={{
            transform: `translate(${x}px,${y}px) scale(${step === 2 ? 0.76 : 1})`,
          }}
        >
          <path
            d="M10 12C-5-7 6-19 16-5c-2-19 18-21 19-2C47-21 62-7 45 9"
            fill="#6f9253"
          />
          <path d="m4 13 54-8 5 27-54 9-5-28Z" fill="#b69a63" />
          <path
            d="m12 19 38-6m-37 16 38-6"
            stroke="#e5d6a7"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="47" cy="5" r="10" fill="#d19a65" />
        </g>
        <g
          className={styles.receipt}
          style={{
            opacity: step === 3 ? 1 : 0,
            transform: step === 3 ? "translateY(0)" : "translateY(10px)",
          }}
        >
          <circle cx="516" cy="169" r="23" fill="#fffdf7" stroke="#d0ddc1" />
          <path
            d="m506 169 7 7 12-14"
            stroke="#69934c"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <text
          x="110"
          y="400"
          fontSize="12"
          fill="#66755c"
          fontFamily="sans-serif"
        >
          A local donor
        </text>
        <text
          x="408"
          y="400"
          fontSize="12"
          fill="#66755c"
          fontFamily="sans-serif"
        >
          A receiving partner
        </text>
      </svg>
      <div className={styles.sceneBottom} aria-hidden="true">
        <span>
          <ProductIcon
            name={step < 2 ? "items" : step === 2 ? "volunteer" : "check"}
            size={18}
          />
          {
            [
              "An offer with a purpose",
              "Both sides have a plan",
              "A resource on its way",
              "An outcome, independently confirmed",
            ][step]
          }
        </span>
        <div>
          {[0, 1, 2, 3].map((i) => (
            <i key={i} data-current={i === step} />
          ))}
        </div>
      </div>
    </div>
  );
}
