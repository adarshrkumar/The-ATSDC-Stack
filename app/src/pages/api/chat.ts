import type { APIRoute } from 'astro';
import { createGateway, streamText } from 'ai';
import { z } from 'zod';

/**
 * Vercel AI SDK Chat API Route
 * Uses AI Gateway pattern - no provider-specific packages needed!
 * Just pass model strings like 'openai/gpt-4o' or 'anthropic/claude-sonnet-4.5'
 *
 * Environment variables:
 * - AI_GATEWAY_API_KEY: Your Vercel AI Gateway key (optional on Vercel, which can use OIDC)
 */

// Validate request schema
const requestSchema = z.object({
    messages: z.array(
        z.object({
            role: z.enum(['user', 'assistant', 'system']),
            content: z.string(),
        })
    ),
    model: z.string().optional().default('openai/gpt-4o'),
    temperature: z.number().min(0).max(2).optional().default(0.7),
    maxTokens: z.number().positive().optional().default(1000),
});

export const POST: APIRoute = async ({ request }) => {
    try {
        // Parse and validate request body
        const body = await request.json();
        const validatedData = requestSchema.parse(body);

        // Stream the response using Vercel AI SDK with AI Gateway
        const gateway = createGateway({
            apiKey: import.meta.env.AI_GATEWAY_API_KEY || process.env.AI_GATEWAY_API_KEY,
        });

        const result = streamText({
            model: gateway(validatedData.model), // e.g., 'openai/gpt-4o'
            messages: validatedData.messages,
            temperature: validatedData.temperature,
            maxOutputTokens: validatedData.maxTokens,
        });

        // Return the stream response
        return result.toUIMessageStreamResponse();
    } catch (error) {
        // Handle Zod validation errors
        if (error instanceof z.ZodError) {
            return new Response(
                JSON.stringify({
                    error: 'Validation error',
                    details: error.errors,
                }),
                {
                    status: 400,
                    headers: {
                        'Content-Type': 'application/json',
                    },
                }
            );
        }

        // Handle other errors
        console.error('Chat API error:', error);
        return new Response(
            JSON.stringify({
                error: 'Internal server error',
                message: error instanceof Error ? error.message : 'Unknown error',
            }),
            {
                status: 500,
                headers: {
                    'Content-Type': 'application/json',
                },
            }
        );
    }
};
