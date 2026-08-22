const form = document.getElementById("airtimeForm");

const message =
  document.getElementById("airtimeMessage");

const button =
  document.getElementById("airtimeButton");


form.addEventListener("submit", async (event) => {

  event.preventDefault();

  const network =
    document.getElementById("network").value;

  const phone =
    document.getElementById("phone").value.trim();

  const amount =
    Number(
      document.getElementById("amountInput").value
    );


  message.textContent = "";
  message.style.color = "#b02a37";


  if (!network) {

    message.textContent =
      "Please select your network.";

    return;
  }


  if (!/^0[7-9][0-1][0-9]{8}$/.test(phone)) {

    message.textContent =
      "Please enter a valid Nigerian phone number.";

    return;
  }


  if (!amount || amount < 50) {

    message.textContent =
      "Minimum airtime amount is ₦50.";

    return;
  }


  button.disabled = true;

  button.innerHTML =
    '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';


  try {

    const response = await fetch(
      "/api/airtime/purchase",
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json"
        },

        body: JSON.stringify({
          network,
          phone,
          amount
        })
      }
    );


    const result =
      await response.json();


    if (!response.ok || !result.success) {

      throw new Error(
        result.message ||
        "Airtime purchase failed."
      );
    }


    message.style.color = "#198754";

    message.textContent =
      result.message ||
      "Airtime purchase successful.";


    form.reset();


  } catch (error) {

    console.error(error);

    message.style.color = "#b02a37";

    message.textContent =
      error.message ||
      "Unable to process airtime purchase.";

  } finally {

    button.disabled = false;

    button.innerHTML =
      '<i class="fa-solid fa-mobile-screen-button"></i> Buy Airtime';

  }

});


function logout() {

  localStorage.removeItem(
    "fintechapp_current_user"
  );

  window.location.href =
    "login.html";
}


window.logout = logout;