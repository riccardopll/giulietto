import { getRandomValues, randomUUID } from "expo-crypto";

globalThis.crypto ??= { getRandomValues, randomUUID } as Crypto;
