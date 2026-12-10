import asyncio
import edge_tts # type: ignore

# Distinct voices: Priya (PM), Rahul (Backend), Sara (Design)
DIALOGUE = [
    ("en-US-AvaNeural", "Alright everyone, let's keep this quick. Our main goal today is locking down the beta launch for next week."),
    ("en-US-AndrewNeural", "Before we set a date, we still have that checkout timeout bug on Android. I'll fix it and push a pull request by tomorrow at 5 PM."),
    ("en-US-AvaNeural", "Got it, Rahul. Given that, let's make a call right now: we are pushing the beta release from Wednesday to Friday, December 18th."),
    ("en-US-EmmaNeural", "That actually helps me a lot. I'll finalize the updated onboarding screens in Figma and share the link by Thursday morning."),
    ("en-US-AvaNeural", "Perfect, thanks Sara. Also, what did we decide on payment retries?"),
    ("en-US-AndrewNeural", "Building a custom retry flow will take too long. Let's just use Stripe's built-in retry webhooks instead. I can integrate that by Wednesday at noon."),
    ("en-US-AvaNeural", "Agreed, let's go with Stripe. I'll send the updated launch timeline to the client by end of day today."),
    ("en-US-EmmaNeural", "Oh, one quick thing before we wrap—someone should probably check if our staging server logs are rotating properly, it was getting slow yesterday."),
    ("en-US-AvaNeural", "Good catch, let's figure out who can take that in Slack. Thanks everyone, see you tomorrow.")
]

async def main():
    with open("meetflow_demo.mp3", "wb") as f:
        for voice, line in DIALOGUE:
            comm = edge_tts.Communicate(line, voice)
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
    print("Created meetflow_demo.mp3")

asyncio.run(main())