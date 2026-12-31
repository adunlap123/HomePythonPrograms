import time
import subprocess
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.chrome.options import Options


filelocation = "\\" + "\\" + "192.168.2.20" + "\\Documents\\vpn\\"
IPTVfile = filelocation + "\\" + "IPTVakd" + "\\" + "akdIPTV.m3u"

# Chromedriver location (keep up to date!)
ChromeDrvLoc = r"C:\Users\akdsh\PycharmProjects\HomePythonPrograms\venv\chromedriver.exe"

# Path to the VLC executable (Windows example)
vlc_path = r"C:\Program Files\VideoLAN\VLC\vlc.exe"

# Optional: Add a path to a video/audio file you want to play immediately
media_path = filelocation + "tokenchannels.m3u"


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
                global fnd_links
                break
            i = i + 1
    #innerHTML will search for text on the actual webpage
    #class will search for a particular class name
    #Xpath can be //button, //* all elements, //a[@href] for all h references

def get_token(channel, url, pretoken ,tdelay,w_method):
    global num_links
    # Set Chrome options
    options = Options()
    options.add_argument(r"user-data-dir=C:\ChromeProfile")
    options.add_argument("--profile-directory=Default")
    options.add_argument("--disable-blink-features=AutomationControlled")
    options.add_argument("--log-level=3")
    options.add_argument("--disable-logging")
    options.add_experimental_option("excludeSwitches", ["enable-logging"])

    service = Service(ChromeDrvLoc)  # or Service("/path/to/chromedriver")
    # Initialize Selenium WebDriver with the service and Chrome options
    driver = webdriver.Chrome(service=service, options=options)

    # Navigate to the URL
    print("Scapping web for token info on: " + channel)
    driver.get(url)
    #if channel == "Pix 11 New York":
    #    #driver.switch_to.frame("p3")
    #    elementclicker(driver, "//*", "p3-splash-splash-img-splash-play-button", "id", 1, True)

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
            global fnd_links
            fnd_links += 1
            # w=overwrite file and a= append to file
            if w_method == "a":
                desired_url = "\n" + desired_url
            with open(media_path, w_method) as file:
                file.write(desired_url)
                print("Desired URL written to " + media_path)
                # Launch VLC
                subprocess.Popen([vlc_path, media_path])
        else:
            print("No desired URL found in the requests.")
    else:
        print("No GET requests found.")

def openurl(url):
    # Set Chrome options
    options = Options()
    options.add_argument("--disable-blink-features=AutomationControlled")
    options.add_argument("--log-level=3")
    options.add_argument("--disable-logging")
    options.add_experimental_option("detach", True)
    options.add_experimental_option("excludeSwitches", ["enable-logging"])
    service = Service(ChromeDrvLoc)  # or Service("/path/to/chromedriver")
    # Initialize Selenium WebDriver with the service and Chrome options
    driver = webdriver.Chrome(service=service, options=options)
    driver.get(url)

def quick_run(channel,desired_url,w_method):

    # Add header
    url = "#EXTINF:0 tvg-id='' tvg-logo=''  group-title='Chicago'," + channel + "\n" + desired_url
    if w_method == "a":
        url = "\n" + url
    with open(media_path, w_method) as file:
        file.write(url)
        print("Desired URL written to " + media_path)

def find_url(searchtext):
    global num_links
    global fnd_links
    num_links +=1
    with open(IPTVfile, "r", encoding="utf-8", errors="ignore") as f:
        lines = f.readlines()
    for i, line in enumerate(lines):
        if searchtext in line:
            print("found URL for: " + searchtext + " ")
            fnd_links += 1
            # Look for the next non-empty line
            for next_line in lines[i+1:]:
                next_line = next_line.strip()
                if next_line.startswith("http"):
                    print(next_line)
                    return next_line
            return None  # Found searchtext but no URL after it

    return None  # searchtext not found


groupwatch = 0
groupwatch = input("Select if you want Morning (1) or Evening (2) or Quick Run Channels (3) Weekend (4) All Channels (5) Radio Stations (6) Mexican (7) or any other for Favorite Lineup: ")
if groupwatch == "1":
    get_token("Pix 11 New York","https://pix11.com/live/","rendition.m3u8?track=video",15,"w")
    get_token("WHDH Boston", "https://whdh.com/on-air-live-stream/", "/master.m3u8?access_token", 15, "w")
    get_token("KOLR 10 Missouri","https://www.ozarksfirst.com/live-stream/","rendition.m3u8?track=",10,"w")
    get_token("DC News Now Shennekia Grimshaw","https://www.dcnewsnow.com/dc-news-now-live-stream/","rendition.m3u8?track=",10,"w")

    filelocation = "\\" + "\\" + "192.168.2.20" + "\\Documents\\Channels\\"
    media_path = filelocation + "QuickChannels.m3u"
    quick_run("WOIO Cleveland 19",find_url("WOIO"),"w")
    quick_run("Fox 6 Milwaukee", find_url("WITI FOX 6"), "a")
    quick_run("WVUE Fox 8 New Orleans", find_url("WVUE"), "a")
    # Launch VLC
    subprocess.Popen([vlc_path, media_path])
elif groupwatch == "2":
    get_token("WAVY-TV Norfolk VA","https://www.wavy.com/video-center/live-stream/","rendition.m3u8?track=",15,"w")
    get_token("KRON 4","https://www.kron4.com/watch-kron4-news-online/","rendition.m3u8?track=",20,"w")
    get_token("WTNH Afternoons","https://www.wtnh.com/watch-live/","rendition.m3u8?track=video",15,"w")
    #get_token("Wood TV 8","https://www.woodtv.com/live-streaming-video/","rendition.m3u8?track=video",15,"w")


elif groupwatch == "3":
    filelocation = "\\" + "\\" + "192.168.2.20" + "\\Documents\\Channels\\"
    media_path = filelocation + "Channels.m3u"
    quick_run("WJBK Fox 2 Detroit", find_url("WJBK"), "w")
    quick_run("WDIV NBC 4 Detroit ", find_url("WDIV"), "a")
    quick_run("WXYZ ABC 7 Detroit", find_url("WXYZ"), "a")

    quick_run("WBTS NBC 10 Boston Pamela Gardner Afternoons", find_url("WBTS"), "a")
    quick_run("WTVJ NBC 6 Florida",find_url("WTVJ"),"a")
    quick_run("WPLG ABC Miami FL",find_url("WPLG"),"a")
    quick_run("WESH Orlando FL", find_url("WESH"), "a")
    quick_run("WJAX CBS 47 Florida",find_url("WJAX"),"a")

    quick_run("WFLD Fox 32 Chicago", find_url("WFLD"), "a")
    quick_run("NBC 5 Chicago", find_url("WMAQ"), "a")
    quick_run("WGN 9 Chicago", find_url("WGN 9"), "a")
    #Milwaukee Group
    quick_run("Fox 6 Milwaukee",find_url("WITI FOX 6"),"a")
    quick_run("WISN 12 Milwaukee", find_url("WISN"), "a")

    quick_run("WFAA ABC 8 Dallas", find_url("WFAA"), "a")
    quick_run("KVUE Austin",find_url("KVUE"), "a")
    quick_run("KDFW Fox 4 Dallas", find_url("KDFW"), "a")

    quick_run("KVVU Las Vegas", find_url("KVVU"), "a")
    quick_run("KPLC LA Mornings", find_url("KPLC"), "a")
    quick_run("KESQ 3 California", find_url("KESQ"), "a")
    quick_run("KUTV Utah Jamie McGriff", find_url("KUTV"), "a")
    quick_run("WOIO Cleveland 19",find_url("WOIO"),"a")
    quick_run("WVUE Fox 8 New Orleans",find_url("WVUE"),"a")
    quick_run("KMOV CBS 4 ST Louis",find_url("KMOV"),"a")
    quick_run("WHNS Fox 8 Carolina", find_url("WHNS"), "a")
    quick_run("KWWL NBC Iowa Morea Turner Weekends", find_url("KWWL"), "a")

    quick_run("WUSA 9 Washington DC", find_url("WUSA"), "a")
    quick_run("WRC-TV NBC 4 Washington DC", find_url("WRC-TV"), "a")
    quick_run("WTTG Fox 5 Washington DC", find_url("WTTG-TV"), "a")


    quick_run("KTVK AZ Family", find_url("KTVK"), "a")
    quick_run("WAGA Fox-5 Atlanta", find_url("WAGA"), "a")
    quick_run("WGCL-TV CBS46 Atlanta", find_url("WGCL"), "a")
    quick_run("WTXF Fox29 Philadelphia", find_url("WTXF"), "a")
    quick_run("Dr Who", find_url("Tubi Doctor Who"), "a")
    quick_run("TV Azteca", find_url("Azteca"), "a")
    quick_run("Canal 6 Mexico City", find_url("XHTDMX-TDT"), "a")
    # Launch VLC
    subprocess.Popen([vlc_path, media_path])

elif groupwatch == "4":

    openurl("https://abc7chicago.com/watch/live/")
    openurl("https://6abc.com/watch/live/")

    media_path = filelocation + "weekend.m3u"
    quick_run("KMOV CBS 4 ST Louis", find_url("KMOV"), "w")
    quick_run("KDFW Fox 4 Dallas", find_url("KDFW"), "a")
    # Launch VLC
    subprocess.Popen([vlc_path, media_path])

elif groupwatch == "5":
    # Launch VLC
    subprocess.Popen([vlc_path, IPTVfile])


elif groupwatch == "6":
    filelocation = "\\" + "\\" + "192.168.2.20" + "\\Documents\\Channels\\"
    media_path = filelocation + "Radio.m3u"
    quick_run("WBBM Radio 780", find_url("WBBM NewsRadio"), "w")
    quick_run("670 The Score", find_url("670"), "a")
    quick_run("WGN Radio", find_url("WGN Radio"), "a")
    quick_run("WJR 760 AM   Detroit",find_url("WJR"),"a")
    quick_run("ESPN 1000",find_url("ESPN 1000"),"a")

    # Launch VLC
    subprocess.Popen([vlc_path, media_path])

elif groupwatch == "7":
    filelocation = "\\" + "\\" + "192.168.2.20" + "\\Documents\\Channels\\"
    media_path = filelocation + "Mexicn.m3u"
    quick_run("TV Azteca", find_url("Azteca"), "w")
    quick_run("Canal 6 Mexico City", find_url("XHTDMX-TDT"), "a")
    quick_run("TVM El Salvador - Sonia Umanzor", find_url("TVM-ELS"), "a")
    quick_run("Telemundo", find_url("Telemundo.us"), "a")
    quick_run("TVP Mazatlan", find_url("Mazatlan"), "a")
    quick_run("TVP Culican",find_url("Culican"),"a")
    quick_run("TVP Obregon",find_url("Obregon"),"a")

    # Launch VLC
    subprocess.Popen([vlc_path, media_path])



else:
    quick_run("Fox 6 Milwaukee", find_url("WITI FOX 6"), "w")
    get_token("WAVY-TV Norfolk VA", "https://www.wavy.com/video-center/live-stream/", "rendition.m3u8?track=", 15, "w")
    get_token("KRON 4", "https://www.kron4.com/watch-kron4-news-online/", "rendition.m3u8?track=video-1&anvsid=", 15, "w")

#get_token("KTLA 5 Los Angeles","https://ktla.com/on-air/live-streaming/","rendition.m3u8?track=",10,"a")
#get_token("Fox 8 Cleveland","https://fox8.com/on-air/live-streaming/","rendition.m3u8?track=video",15,"a")

print(str(fnd_links) + " out of " + str(num_links) + " links found")