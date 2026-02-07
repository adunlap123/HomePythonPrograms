import time
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

#url = "https://www.foxcarolina.com/livestream/"
filelocation = "\\" + "\\" + "192.168.2.20" + "\\Documents\\vpn\\"
global num_links
global fnd_links
num_links = 0
fnd_links = 0

def extract_desired_url(requests, pretok):
    # Search for the desired URL in the requests
    for request in requests:
        if pretok in request:
            return request
    return None


def get_get_requests(driver):
    try:
        # Execute JavaScript to capture network requests
        requests = driver.execute_script("""
            var performance = window.performance || window.webkitPerformance || window.msPerformance || window.mozPerformance;
            if (!performance) {
                return [];
            }
            var entries = performance.getEntriesByType("resource");
            var urls = [];
            for (var i = 0; i < entries.length; i++) {
                urls.push(entries[i].name);
            }
            return urls;
        """)
        return requests
    except Exception as e:
        print("An error occurred:", e)
        return None
    finally:
        driver.quit()

def elementclicker(Webpage, XpathFilter,  SrchCriteria, SrchAttrib, Itercount, JavaClick):
    print("Initiating Element Clicker for Search Criteria: " + SrchCriteria)
    links = Webpage.find_elements("xpath", XpathFilter)
    i = 1
    for link in links:
        if SrchCriteria in link.get_attribute(SrchAttrib):
            print("found link iteration " + str(Itercount) + " of: " + link.get_attribute(SrchAttrib))
            if i == Itercount:
                if JavaClick:
                    Webpage.execute_script("arguments[0].click();", link)
                else:
                    link.click()
                break
            i = i + 1
    #innerHTML will search for text on the actual webpage
    #class will search for a particular class name
    #Xpath can be //button, //* all elements, //a[@href] for all h references

def get_token(channel, url, pretoken ,tdelay,w_method):
    global num_links
    global fnd_links
    # Set Chrome options
    options = webdriver.ChromeOptions()
    #options.add_argument("--headless")  # To run Chrome in headless mode
    # show browser window
    options.add_experimental_option("detach",True)
    # Initialize Selenium WebDriver with the service and Chrome options
    driver = webdriver.Chrome(options=options)

    # Navigate to the URL
    print("Scapping web for token info on: " + channel)
    driver.get(url)
    if channel == "Pix 11 New York":
        #driver.switch_to.frame("p3")
        elementclicker(driver, "//*", "p3-splash-splash-img-splash-play-button", "id", 1, True)

    #if channel == "Weather Nation":
    #    time.sleep(5)
    #    elementclicker(driver, "//a[@href]", "Live TV", "innerHTML", 1, False)
    # Wait for the video player element to be present
    try:
        video_player = WebDriverWait(driver, tdelay).until(EC.presence_of_element_located((By.CLASS_NAME, "video-player")))
        print("Video player loaded successfully.")
    except:
        pass  # Do nothing if the video player is not found, the message will not be printed


    # Call the function to get GET requests
    get_requests = get_get_requests(driver)

    # Extract the desired URL
    num_links +=1
    if get_requests:
        desired_url = extract_desired_url(get_requests, pretoken)
        if desired_url:
            print("Desired URL found:", desired_url)
            # Add header
            desired_url = "#EXTINF:0 tvg-id='' tvg-logo='' group-title=''," + channel + "\n" + desired_url
            # Write the desired URL to the file
            fnd_links += 1
            # w=overwrite file and a= append to file
            if w_method == "a":
                desired_url = "\n" + desired_url
            with open(filelocation + "tokenchannels.m3u", w_method) as file:
                file.write(desired_url)
                print("Desired URL written to tokenchannels.m3u")
        else:
            print("No desired URL found in the requests.")
    else:
        print("No GET requests found.")

#get_token("https://thetvapp.to/tv/mtv-live-stream/","MTVEast.m3u8?token=",30,"a")
get_token("WHNS Fox Carolina","https://www.foxcarolina.com/livestream/","master.m3u8?access_token=",1,"w")
get_token("KSNF 16 Missouri","https://www.fourstateshomepage.com/ksnf-stream/","rendition.m3u8?track=",0,"a")
get_token("WAVY-TV Norfolk VA","https://www.wavy.com/video-center/live-stream/","manifest.m3u8?encp=",0,"a")
get_token("KOLR 10 Missouri","https://www.ozarksfirst.com/live-stream/","rendition.m3u8?track=",0,"a")
get_token("WGN Chicago","https://wgntv.com/on-air/live-streaming/","rendition.m3u8?track=video-1&anvsid=",15,"a")
get_token("KTLA 5 Los Angeles","https://ktla.com/on-air/live-streaming/","rendition.m3u8?track=",10,"a")
get_token("Fox 8 Cleveland","https://fox8.com/on-air/live-streaming/","rendition.m3u8?track=video",15,"a")
#get_token("Weather Nation","https://pluto.tv/us/live-tv/628bf0d780ccfd0007d5d5dc","use1-1.prd.pluto.tv",40,"a")
#get_token("Pix 11 New York","https://pix11.com/live/","rendition.m3u8?track=video-1",20,"a")
print(str(fnd_links) + " out of " + str(num_links) + " links found")