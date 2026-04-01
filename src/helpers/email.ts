import emailjs from "@emailjs/browser";
export const sendEmail = async (
  name: string,
  phone: string,
  orderType: string,
  description: string,
  value: string | number,
  orderStatus: string,
  paymentStatus: string,
  paymentMethod: string
) => {
  const now = new Date();
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(now);
  const formData = {
    clientName: name,
    phone: phone,
    orderType: orderType,
    description: description,
    value: value,
    orderStatus: orderStatus,
    paymentMethod: paymentMethod,
    paymentStatus: paymentStatus,
    createdAt: formatted,
  };

  try {
    const response = await emailjs.send(
      "service_3cacebr",
      "template_tiwd72r",
      formData,
      "dVxrsQX5mBChTxpaz"
    );

    if (response.status == 200) {
      console.log("E-mail enviado com sucesso!");
    }
  } catch (error) {
    console.error('Error sending email:', error);
    throw error;
  }
};