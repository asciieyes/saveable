<template>
    <NuxtLayout name="service-page">
        <template #form>
            <form class="service-form" @submit.prevent="extract">
                <Heading> Extract audio from video </Heading>

                <p class="white-text">
                    Extracting process happens in your browser, so your videos
                    isn't uploaded to anywhere
                </p>

                <FileUploadArea v-model="uploadedFile" accept="video/*">
                    Upload a video (<mark class="white-text">click</mark>
                    or
                    <mark class="white-text">drag and drop</mark>)
                </FileUploadArea>

                <LoadingButton :loading="loading"> Extract </LoadingButton>

                <ErrorText :visible="errorTextVisible">
                    {{ errorText }}
                </ErrorText>
            </form>
        </template>

        <template #icon>
            <img
                src="~~/assets/images/sound-wave.svg"
                alt="Sound wave"
                class="page-icon"
            />
        </template>
    </NuxtLayout>
</template>

<script lang="ts" setup>
import JsFileDownloader from 'js-file-downloader'
import { DEFAULT_SERVER_EXTRACT_ERROR_MESSAGE } from '~/constants/messages'

useHead({
    title: 'Extract audio from video | Saveable',
})

const { errorTextVisible, errorText, showErrorText } = useErrorText()
const loading = ref(false)

const uploadedFile = ref<File | null>()

const { waitForFfmpeg } = useFfmpegWasm()

async function extract() {
    if (uploadedFile.value) {
        if (!uploadedFile.value.type.startsWith('video/')) {
            showErrorText('File must be a video')
            return
        }

        loading.value = true

        const videoFilename = uploadedFile.value.name.split('.')[0]
        const videoBuffer = await uploadedFile.value.arrayBuffer()

        try {
            const ffmpeg = await waitForFfmpeg()

            const targetVideoFilename =
                'videoToExtractFrom.' + uploadedFile.value.type.split('/')[1]

            await ffmpeg.writeFile(
                targetVideoFilename,
                new Uint8Array(videoBuffer, 0, videoBuffer.byteLength),
            )

            await ffmpeg.exec(['-i', targetVideoFilename, 'extractedAudio.mp3'])

            const extractedAudio = await ffmpeg.readFile('extractedAudio.mp3')
            if (!(extractedAudio instanceof Uint8Array)) {
                console.error(
                    'Unexpected ffmpeg output: expected Uint8Array instead of ' +
                        typeof extractedAudio,
                )
                throw new TypeError('Unexpected error occurred')
            }

            await ffmpeg.deleteFile('extractedAudio.mp3')

            new JsFileDownloader({
                url: URL.createObjectURL(
                    new Blob([extractedAudio.buffer], { type: 'audio/mpeg' }),
                ),
                filename: videoFilename + '.mp3',
                contentType: 'audio/mpeg',
            })

            loading.value = false
        } catch (error) {
            loading.value = false
            showErrorText(
                `${DEFAULT_SERVER_EXTRACT_ERROR_MESSAGE}. Error: ${error}`,
            )
        }
    } else {
        showErrorText('You need to upload video to extract audio from it')
    }
}
</script>

<style lang="scss" scoped></style>
