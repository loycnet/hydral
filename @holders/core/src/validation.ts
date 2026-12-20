/** How serious a validation message is, from most to least severe. */
export type Severity = 'Error' | 'Warning' | 'Note' | 'Info' | 'Debug';

/** A validation message, with the same fields as Barreleye's `Message`. */
export class Message {
    constructor(
        public readonly message: string,
        public readonly severity: Severity = 'Error',
        /** A shorter form of `message` that widgets prefer to show next to a field. */
        public readonly shortMessage?: string | null,
        public context?: string) {}
}

/** Validation messages keyed by the `$name` of the holder they are about, such as
 *  `'hydraulics.pumpSize'`. The key `''` means the object as a whole. */
export type ValidationIssues = ReadonlyMap<string, readonly Message[]>;

const severityRanks: Readonly<Record<Severity, number>> = { Error: 4, Warning: 3, Note: 2, Info: 1, Debug: 0 };

/** Returns the most severe of the messages, or the first of several equally severe ones. */
export function getMostSevere(messages: readonly Message[]): Message | undefined {
    let worst: Message | undefined;
    for (const message of messages) {
        if (!worst || severityRanks[message.severity] > severityRanks[worst.severity])
            worst = message;
    }
    return worst;
}

/** Converts whatever a `catch` clause receives into an error `Message`. */
export function getThrownMessage(thrown: unknown): Message {
    return new Message(thrown instanceof Error ? thrown.message : String(thrown));
}
