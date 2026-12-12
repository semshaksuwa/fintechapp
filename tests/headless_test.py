from playwright.sync_api import sync_playwright


def run():
    base = "http://localhost:8000"
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()
        try:
            print('Opening signup page...')
            page.goto(f"{base}/signup.html", timeout=15000)
            page.wait_for_selector('#signupForm', timeout=8000)

            print('Filling signup form...')
            page.fill('#signupFullName', 'Playwright Test')
            email = 'playwright+test@example.com'
            page.fill('#signupEmail', email)
            page.fill('#signupPhone', '08012345678')
            page.fill('#signupAddress', 'Test address')
            page.fill('#signupPassword', 'TestPass123!')
            page.fill('#signupConfirmPassword', 'TestPass123!')
            try:
                # checkbox may be required
                page.check('#signupTerms')
            except Exception:
                pass

            print('Submitting signup...')
            page.click('#signupButton')

            # wait for either success message or an error
            try:
                page.wait_for_selector('.auth-message.success', timeout=12000)
                print('SIGNUP: success (found success message)')
            except Exception:
                try:
                    msg = page.inner_text('#signupMessage')
                    print('SIGNUP message:', msg)
                except Exception as e:
                    print('SIGNUP: no clear result, exception:', e)

            print('Opening login page...')
            page.goto(f"{base}/login.html", timeout=10000)
            page.wait_for_selector('#loginForm', timeout=8000)

            print('Filling login form...')
            page.fill('#loginIdentifier', email)
            page.fill('#loginPassword', 'TestPass123!')
            page.click('#loginForm button[type=submit]')

            # wait for navigation to index.html or for message
            try:
                page.wait_for_url(f"{base}/index.html", timeout=10000)
                print('LOGIN: navigated to index.html')
            except Exception:
                try:
                    msg = page.inner_text('#loginMessage')
                    print('LOGIN message:', msg)
                except Exception as e:
                    print('LOGIN: unknown result, exception:', e)

        except Exception as e:
            print('ERROR during test flow:', repr(e))
        finally:
            try:
                context.close()
                browser.close()
            except Exception:
                pass


if __name__ == '__main__':
    run()
