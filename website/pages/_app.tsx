import 'styles/globals.css'

import 'styles/cmdk/vercel.css'
import 'styles/cmdk/linear.css'
import 'styles/cmdk/raycast.css'
import 'styles/cmdk/framer.css'

import type { AppProps } from 'next/app'
import { ThemeProvider } from 'next-themes'
import Head from 'next/head'

const title = '⌘K'
const description = 'Fast, composable, unstyled command menu for React'
const siteUrl = 'https://cmdk.paco.me'

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Head>
        <link rel="shortcut icon" href="/favicon.svg" />
        <title>{`${description} — ${title}`}</title>
        <meta name="description" content={description} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={siteUrl} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description + '.'} />
        <meta property="og:image" content={`${siteUrl}/og.png`} />
        <meta property="og:image:alt" content={title} />
      </Head>
      <ThemeProvider disableTransitionOnChange attribute="class">
        <Component {...pageProps} />
      </ThemeProvider>
    </>
  )
}
