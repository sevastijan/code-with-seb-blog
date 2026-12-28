workspace "Bookshop" "An online shop for second-hand books" {

    !identifiers hierarchical

    configuration {
        scope softwaresystem
    }

    model {
        buyer = person "Buyer" "Searches for and orders books"
        seller = person "Seller" "Lists books and ships orders"

        payments = softwareSystem "Payment provider" "Takes card payments" "External"
        courier = softwareSystem "Courier" "Delivers parcels" "External"

        shop = softwareSystem "Bookshop" "Lets people buy and sell used books" {
            !docs docs
            !adrs decisions

            web = container "Web app" "Pages for buyers and sellers" "Next.js"
            api = container "API" "Orders, listings and accounts" "NestJS" {
                orders = component "Orders" "Creates and tracks orders" "NestJS module"
                listings = component "Listings" "Manages books for sale" "NestJS module"
                billing = component "Billing" "Talks to the payment provider" "NestJS module"
            }
            worker = container "Worker" "Sends e-mails and books couriers" "Node.js"
            db = container "Database" "Orders, listings, accounts" "PostgreSQL" "Database"
            queue = container "Queue" "Jobs waiting for the worker" "Redis Streams" "Database"
        }

        buyer -> shop.web "Searches and orders in" "HTTPS"
        seller -> shop.web "Lists books in" "HTTPS"
        shop.web -> shop.api.orders "Places orders through" "JSON over HTTPS"
        shop.web -> shop.api.listings "Reads and edits books through" "JSON over HTTPS"
        shop.api.orders -> shop.api.billing "Requests a payment from" "Function call"
        shop.api.orders -> shop.db "Stores orders in" "SQL"
        shop.api.listings -> shop.db "Stores books in" "SQL"
        shop.api.orders -> shop.queue "Adds shipping jobs to" "RESP"
        shop.api.billing -> payments "Charges cards with" "JSON over HTTPS"
        shop.worker -> shop.queue "Takes jobs from" "RESP"
        shop.worker -> courier "Books pickups with" "JSON over HTTPS"
    }

    views {
        systemContext shop "Context" {
            include *
            autoLayout lr
        }
        container shop "Containers" {
            include *
            autoLayout lr
        }
        component shop.api "ApiComponents" {
            include *
            autoLayout lr
        }
        dynamic shop "PlaceOrder" "What happens when a buyer orders a book" {
            buyer -> shop.web "Clicks order"
            shop.web -> shop.api "Sends the order"
            shop.api -> payments "Charges the card"
            shop.api -> shop.db "Saves the order"
            shop.api -> shop.queue "Adds a shipping job"
            shop.worker -> shop.queue "Takes the job"
            shop.worker -> courier "Books a pickup"
            autoLayout lr
        }
        styles {
            element "External" {
                background #dddddd
            }
            element "Database" {
                shape Cylinder
            }
        }
    }
}
