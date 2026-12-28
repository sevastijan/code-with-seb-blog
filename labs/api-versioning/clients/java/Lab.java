import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import org.openapitools.client.ApiClient;
import org.openapitools.client.api.DefaultApi;

/** Reads every case with a generated client and with a plain Jackson 2 mapper. */
public class Lab {
  record Customer(String name) {}

  record PlainOrder(String id, int number, String status, int total, OffsetDateTime createdAt, String note, Customer customer) {}

  interface Load {
    Object[] order(String base) throws Exception;
  }

  public static void main(String[] args) throws Exception {
    run("Java, openapi-generator", base -> {
      ApiClient client = new ApiClient();
      client.updateBaseUri(base);
      var o = new DefaultApi(client).getOrder("ord_1");
      return new Object[] {o.getNumber(), o.getStatus(), o.getTotal(), o.getCreatedAt(), o.getNote(),
          o.getCustomer() == null ? null : o.getCustomer().getName()};
    });
    ObjectMapper mapper = new ObjectMapper().registerModule(new JavaTimeModule());
    run("Java, Jackson 2 defaults", base -> {
      var request = HttpRequest.newBuilder(URI.create(base + "/orders/ord_1")).build();
      var body = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString()).body();
      var o = mapper.readValue(body, PlainOrder.class);
      return new Object[] {o.number(), o.status(), o.total(), o.createdAt(), o.note(), o.customer() == null ? null : o.customer().name()};
    });
  }

  static void run(String name, Load load) throws Exception {
    for (String id : Files.readAllLines(Path.of("specs/cases.txt"))) {
      try {
        Object[] seen = load.order("http://127.0.0.1:4010/" + id);
        System.out.println(String.join("\t", name, id, "read", String.join(" | ", java.util.Arrays.stream(seen).map(String::valueOf).toList())));
      } catch (Exception e) {
        String message = String.valueOf(e.getMessage()).replaceAll("\\s+", " ");
        System.out.println(String.join("\t", name, id, "ERROR", message.substring(0, Math.min(160, message.length()))));
      }
    }
  }
}
