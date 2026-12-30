let cartService;

class ShoppingCartService {

    cart = {
        items:[],
        total:0
    };

    addToCart(productId)
    {
        const url = `${config.baseUrl}/cart/products/${productId}`;
        // const headers = userService.getHeaders();

        axios.post(url, {})// ,{headers})
            .then(response => {
                this.setCart(response.data)

                this.updateCartDisplay()

            })
            .catch(error => {

                const data = {
                    error: "Add to cart failed."
                };

                templateBuilder.append("error", data, "errors")
            })
    }

    setCart(data)
    {
        this.cart = {
            items: [],
            total: 0
        }

        this.cart.total = data.total;

        for (const [key, value] of Object.entries(data.items)) {
            this.cart.items.push(value);
        }
    }

    loadCart()
    {

        const url = `${config.baseUrl}/cart`;

        axios.get(url)
            .then(response => {
                this.setCart(response.data)

                this.updateCartDisplay()

            })
            .catch(error => {

                const data = {
                    error: "Load cart failed."
                };

                templateBuilder.append("error", data, "errors")
            })

    }

    loadCartPage()
    {
        // templateBuilder.build("cart", this.cart, "main");

        const main = document.getElementById("main")
        main.innerHTML = "";

        let div = document.createElement("div");
        div.classList="filter-box";
        main.appendChild(div);

        const contentDiv = document.createElement("div")
        contentDiv.id = "content";
        contentDiv.classList.add("content-form");

        const cartHeader = document.createElement("div")
        cartHeader.classList.add("cart-header")

        const h1 = document.createElement("h1")
        h1.innerText = "Cart";
        cartHeader.appendChild(h1);

        const button = document.createElement("button");
        button.classList.add("btn")
        button.classList.add("btn-danger")
        button.innerText = "Clear";
        button.addEventListener("click", () => this.clearCart());
        cartHeader.appendChild(button)

        contentDiv.appendChild(cartHeader)
        main.appendChild(contentDiv);

        //* If the cart has no items, show a simple message instead of the items list
        if (this.cart.items.length === 0)
        {
            const emptyMessage = document.createElement("p");
            emptyMessage.classList.add("cart-empty");
            emptyMessage.innerText = "Your cart is empty.";
            contentDiv.appendChild(emptyMessage);
            return;
        }

        // let parent = document.getElementById("cart-item-list");
        //* Build one cart row per item returned from the backend
        this.cart.items.forEach(item => {
            this.buildItem(item, contentDiv)
        });

        //* Summary footer at the bottom of the cart with the total and Checkout button
        const summary = document.createElement("div");
        summary.classList.add("cart-summary");

        //* Use the total calculated by the backend ShoppingCart.getTotal()
        const total = document.createElement("h3");
        total.classList.add("cart-total");
        total.innerText = `Total: $${this.formatPrice(this.cart.total)}`;
        summary.appendChild(total);

        //* Checkout button calls this.checkout() and passes itself so it can be disabled during the request
        const checkoutButton = document.createElement("button");
        checkoutButton.classList.add("btn", "btn-success");
        checkoutButton.innerText = "Checkout";
        checkoutButton.addEventListener("click", () => this.checkout(checkoutButton));
        summary.appendChild(checkoutButton);

        contentDiv.appendChild(summary);
    }

    buildItem(item, parent)
    {
        let outerDiv = document.createElement("div");
        outerDiv.classList.add("cart-item");

        let div = document.createElement("div");
        outerDiv.appendChild(div);
        let h4 = document.createElement("h4")
        h4.innerText = item.product.name;
        div.appendChild(h4);

        let photoDiv = document.createElement("div");
        photoDiv.classList.add("photo")
        let img = document.createElement("img");
        img.src = `./images/products/${item.product.imageUrl}`
        img.addEventListener("click", () => {
            showImageDetailForm(item.product.name, img.src)
        })
        photoDiv.appendChild(img)
        let priceH4 = document.createElement("h4");
        priceH4.classList.add("price");
        priceH4.innerText = `$${item.product.price}`;
        photoDiv.appendChild(priceH4);
        outerDiv.appendChild(photoDiv);

        let descriptionDiv = document.createElement("div");
        descriptionDiv.innerText = item.product.description;
        outerDiv.appendChild(descriptionDiv);

        let quantityDiv = document.createElement("div")
        quantityDiv.innerText = `Quantity: ${item.quantity}`;
        outerDiv.appendChild(quantityDiv)


        parent.appendChild(outerDiv);
    }

    checkout(button)
    {
        //* Guard: the backend rejects an empty cart with 400, so don't send the request
        if (this.cart.items.length === 0)
        {
            templateBuilder.append("error", { error: "Your cart is empty." }, "errors");
            return;
        }

        //* Prevent double-clicking Checkout while the request is running
        if (button) button.disabled = true;

        //* POST /orders takes no body; the backend uses the current user's cart and profile address
        const url = `${config.baseUrl}/orders`;
        //* Save the total now because we clear the cart object after a successful order
        const total = this.cart.total;

        //* userService.getHeaders() adds the Authorization: Bearer <token> header
        axios.post(url, {}, { headers: userService.getHeaders() })
            .then(response => {
                //* Backend clears the cart after saving the order; keep the UI in sync
                this.cart = {
                    items: [],
                    total: 0
                };

                //* Reset the cart badge in the header to 0
                this.updateCartDisplay();
                //* Show the saved order returned by the backend (201 Created)
                this.showOrderConfirmation(response.data, total);
            })
            .catch(error => {
                //* Re-enable the button so the user can fix their cart/profile and try again
                if (button) button.disabled = false;

                //* Prefer the backend message (e.g. "Shipping address is incomplete.") when present
                const message = error.response && error.response.data && error.response.data.message
                    ? error.response.data.message
                    : "Checkout failed. Make sure your cart has items and your profile has a complete shipping address.";

                templateBuilder.append("error", { error: message }, "errors");
            });
    }

    showOrderConfirmation(order, total)
    {
        //* Map the backend OrderLineItem list into the simpler shape the Mustache template needs
        const lineItems = (order.lineItems || []).map(item => ({
            name: item.product ? item.product.name : `Product #${item.productId}`,
            quantity: item.quantity,
            //* Line total = price snapshot at checkout × quantity
            lineTotal: this.formatPrice(Number(item.salesPrice) * item.quantity)
        }));

        //* Data passed to templates/order-confirmation.html
        const data = {
            orderId: order.orderId,
            date: order.date,
            address: order.address,
            city: order.city,
            state: order.state,
            zip: order.zip,
            lineItems: lineItems,
            total: this.formatPrice(total)
        };

        //* Replace the cart page with the confirmation view
        templateBuilder.build("order-confirmation", data, "main");
    }

    formatPrice(value)
    {
        //* Always display money with two decimal places, e.g. 59.9 -> 59.90
        return Number(value || 0).toFixed(2);
    }

    clearCart()
    {

        const url = `${config.baseUrl}/cart`;

        axios.delete(url)
             .then(response => {
                 this.cart = {
                     items: [],
                     total: 0
                 }

                 this.cart.total = response.data.total;

                 for (const [key, value] of Object.entries(response.data.items)) {
                     this.cart.items.push(value);
                 }

                 this.updateCartDisplay()
                 this.loadCartPage()

             })
             .catch(error => {

                 const data = {
                     error: "Empty cart failed."
                 };

                 templateBuilder.append("error", data, "errors")
             })
    }

    updateCartDisplay()
    {
        try {
            const itemCount = this.cart.items.length;
            const cartControl = document.getElementById("cart-items")

            cartControl.innerText = itemCount;
        }
        catch (e) {

        }
    }
}





document.addEventListener('DOMContentLoaded', () => {
    cartService = new ShoppingCartService();

    if(userService.isLoggedIn())
    {
        cartService.loadCart();
    }

});
