import "server-only";
import { isBillingDenial, runOpenAIRequest, classifyOpenAIError } from "./openai-execution";

import OpenAI, { type ClientOptions } from "openai";
import type { Transcription } from "openai/resources/audio/transcriptions";
import type {
  ArchitectureTranscriptionProvider,
  ArchitectureTranscriptionProviderResult,
} from "../application/architecture-transcription";
import {
  ARCHITECTURE_TRANSCRIPTION_PROVIDER_TIMEOUT_MS,
  type ArchitectureTranscriptionConfig,
} from "./architecture-transcription-config";

export type ArchitectureAudioClient = {
  audio: {
    transcriptions: {
      create(request: { file: File; model: string; response_format: "json"; languages: string[] },
        options: { signal: AbortSignal }): Promise<Pick<Transcription, "text">>;
    };
  };
};

type ProviderFailure = Extract<ArchitectureTranscriptionProviderResult, { ok: false }>["type"];

function failed(type: ProviderFailure): ArchitectureTranscriptionProviderResult {
  return { ok: false, type };
}

function normalizeProviderError(error: unknown): ArchitectureTranscriptionProviderResult | undefined {
  if (error instanceof OpenAI.APIConnectionTimeoutError) return failed("transcription-timeout");
  if (error instanceof OpenAI.APIConnectionError) return failed("provider-unavailable");
  if (error instanceof OpenAI.APIError) {
    if (isBillingDenial(error.code)) {
      return failed("configuration-unavailable");
    }
    if (error.status === 400) return failed("invalid-audio");
    if ([401, 403, 404].includes(error.status ?? -1)) return failed("configuration-unavailable");
    if (error.status === 429) return failed("transcription-rate-limited");
    if (error.status === 408 || error.status === 504) return failed("transcription-timeout");
    if (error.status !== undefined && error.status >= 500) return failed("provider-unavailable");
    return failed("transcription-failed");
  }
}

export function createOpenAIArchitectureTranscriptionProvider(
  config: ArchitectureTranscriptionConfig,
  createClient: (options: ClientOptions) => ArchitectureAudioClient = (options) => new OpenAI(options),
): ArchitectureTranscriptionProvider {
  const client = createClient({
    apiKey: config.apiKey,
    baseURL: "https://api.openai.com/v1",
    timeout: ARCHITECTURE_TRANSCRIPTION_PROVIDER_TIMEOUT_MS,
    maxRetries: 0,
    logLevel: "off",
  });

  return {
    async transcribe(input, signal) {
      if (signal.aborted) return failed("transcription-canceled");
      try {
        const extension = input.mediaType === "audio/webm" ? "webm" : "mp4";
        const file = new File([input.audio.slice()], `architecture-recording.${extension}`, { type: input.mediaType });
        const response = await runOpenAIRequest(signal, ARCHITECTURE_TRANSCRIPTION_PROVIDER_TIMEOUT_MS, (sdkSignal) =>
          client.audio.transcriptions.create({
            model: config.model,
            file,
            response_format: "json",
            languages: ["en"],
          }, { signal: sdkSignal }));
        if (signal.aborted) return failed("transcription-canceled");
        return { ok: true, output: response.text };
      } catch (error) {
        if (signal.aborted) return failed("transcription-canceled");
        const normalized = normalizeProviderError(error);
        if (normalized) return classifyOpenAIError(error, normalized);
        throw error;
      }
    },
  };
}
