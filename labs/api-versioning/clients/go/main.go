package main

import (
	"context"
	"fmt"
	"os"
	"strings"
)

// Reads every case with the client from oapi-codegen.
func main() {
	cases, err := os.ReadFile("../specs/cases.txt")
	if err != nil {
		panic(err)
	}
	for _, id := range strings.Split(string(cases), "\n") {
		client, _ := NewClientWithResponses("http://127.0.0.1:4010/" + id)
		response, err := client.GetOrderWithResponse(context.Background(), "ord_1")
		if err != nil {
			fmt.Printf("Go, oapi-codegen\t%s\tERROR\t%s\n", id, err)
			continue
		}
		o := response.JSON200
		note := "nil"
		if o.Note != nil {
			note = *o.Note
		}
		fmt.Printf("Go, oapi-codegen\t%s\tread\t%d | %s | %d | %s | %s | %q\n", id, o.Number, o.Status, o.Total, o.CreatedAt, note, o.Customer.Name)
	}
}
